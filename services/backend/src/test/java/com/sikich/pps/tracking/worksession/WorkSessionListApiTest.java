package com.sikich.pps.tracking.worksession;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.identity.user.User;
import com.sikich.pps.identity.user.UserRepository;
import com.sikich.pps.planning.area.Area;
import com.sikich.pps.planning.area.AreaRepository;
import com.sikich.pps.planning.goal.Goal;
import com.sikich.pps.planning.goal.GoalPriority;
import com.sikich.pps.planning.goal.GoalRepository;
import com.sikich.pps.planning.task.Task;
import com.sikich.pps.planning.task.TaskPriority;
import com.sikich.pps.planning.task.TaskRepository;
import com.sikich.pps.planning.task.TaskType;
import com.sikich.pps.shared.security.JwtTokenService;
import com.sikich.pps.support.AbstractIntegrationTest;

@AutoConfigureMockMvc
@Transactional
class WorkSessionListApiTest extends AbstractIntegrationTest {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private TaskRepository taskRepository;

	@Autowired
	private GoalRepository goalRepository;

	@Autowired
	private AreaRepository areaRepository;

	@Autowired
	private WorkSessionRepository workSessionRepository;

	@Autowired
	private JwtTokenService jwtTokenService;

	private User user1;
	private User user2;
	private String token1;
	private String token2;
	private Task task1;

	@BeforeEach
	void setupData() {
		user1 = createUser();
		user2 = createUser();
		token1 = jwtTokenService.createAccessToken(user1);
		token2 = jwtTokenService.createAccessToken(user2);
		task1 = taskRepository.save(new Task(
				UUID.randomUUID(), user1.getId(), null, "Kafka consumer", null,
				TaskType.DEEP_WORK, 90, null, null, null, TaskPriority.HIGH));
	}

	@Test
	void unauthenticatedRequestIsRejected() throws Exception {
		mockMvc.perform(get("/api/v1/work-sessions"))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void listOwnSessionsNewestFirst() throws Exception {
		completeSession(task1.getId(), 60, "first", 120);
		completeSession(task1.getId(), 30, "second", 30);

		mockMvc.perform(get("/api/v1/work-sessions")
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(2))
				.andExpect(jsonPath("$[0].resultNote").value("second"))
				.andExpect(jsonPath("$[0].taskTitle").value("Kafka consumer"))
				.andExpect(jsonPath("$[0].durationMinutes").value(30))
				.andExpect(jsonPath("$[1].resultNote").value("first"));
	}

	@Test
	void foreignSessionsAreNotListed() throws Exception {
		completeSession(task1.getId(), 60, "mine", 60);

		mockMvc.perform(get("/api/v1/work-sessions")
						.header("Authorization", "Bearer " + token2))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(0));
	}

	@Test
	void taskLinkedSessionIncludesItsGoalContext() throws Exception {
		Goal goal = goalRepository.save(new Goal(
				UUID.randomUUID(), user1.getId(), "Java Backend", null,
				GoalPriority.HIGH, null, null));
		Area area = areaRepository.save(new Area(
				UUID.randomUUID(), goal.getId(), "Spring", null, 1));
		Task goalTask = taskRepository.save(new Task(
				UUID.randomUUID(), user1.getId(), area.getId(), "Security module", null,
				TaskType.DEEP_WORK, 60, null, null, null, TaskPriority.HIGH));
		completeSession(goalTask.getId(), 45, "JWT flow", 60);

		mockMvc.perform(get("/api/v1/work-sessions")
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[0].goalId").value(goal.getId().toString()))
				.andExpect(jsonPath("$[0].goalTitle").value("Java Backend"));
	}

	@Test
	void limitIsClamped() throws Exception {
		completeSession(task1.getId(), 60, "one", 120);
		completeSession(task1.getId(), 30, "two", 30);

		mockMvc.perform(get("/api/v1/work-sessions")
						.header("Authorization", "Bearer " + token1)
						.param("limit", "1"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(1))
				.andExpect(jsonPath("$[0].resultNote").value("two"));

		mockMvc.perform(get("/api/v1/work-sessions")
						.header("Authorization", "Bearer " + token1)
						.param("limit", "1000"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(2));
	}

	private void completeSession(UUID taskId, int minutes, String note, int minutesAgo) {
		Instant start = Instant.now().minus(minutesAgo, ChronoUnit.MINUTES);
		WorkSession session = new WorkSession(
				UUID.randomUUID(), user1.getId(), taskId, start, TrackingMethod.TIMER);
		session.complete(start.plus(minutes, ChronoUnit.MINUTES), note);
		workSessionRepository.saveAndFlush(session);
	}

	private User createUser() {
		return userRepository.save(new User(
				UUID.randomUUID(),
				"session-list-" + UUID.randomUUID() + "@example.com",
				"hash",
				"Europe/Prague",
				"ru"));
	}
}
