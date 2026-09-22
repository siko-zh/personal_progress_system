package com.sikich.pps.progress;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.identity.user.User;
import com.sikich.pps.identity.user.UserRepository;
import com.sikich.pps.planning.task.Task;
import com.sikich.pps.planning.task.TaskPriority;
import com.sikich.pps.planning.task.TaskRepository;
import com.sikich.pps.planning.task.TaskType;
import com.sikich.pps.shared.security.JwtTokenService;
import com.sikich.pps.support.AbstractIntegrationTest;
import com.sikich.pps.tracking.worksession.TrackingMethod;
import com.sikich.pps.tracking.worksession.WorkSession;
import com.sikich.pps.tracking.worksession.WorkSessionRepository;

@AutoConfigureMockMvc
@Transactional
class DashboardApiTest extends AbstractIntegrationTest {

	private static final ZoneId ZONE = ZoneId.of("Europe/Prague");

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private TaskRepository taskRepository;

	@Autowired
	private WorkSessionRepository workSessionRepository;

	@Autowired
	private JwtTokenService jwtTokenService;

	private User user;
	private String token;

	@BeforeEach
	void setupData() {
		user = userRepository.save(new User(
				UUID.randomUUID(),
				"dashboard-" + UUID.randomUUID() + "@example.com",
				"hash",
				"Europe/Prague",
				"ru"));
		token = jwtTokenService.createAccessToken(user);
	}

	@Test
	void unauthenticatedRequestIsRejected() throws Exception {
		mockMvc.perform(get("/api/v1/dashboard/today"))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void todayContainsMomentumStreakAndCapacity() throws Exception {
		completeSessionOn(LocalDate.now(ZONE), 120);

		mockMvc.perform(get("/api/v1/dashboard/today")
						.header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.date").value(LocalDate.now(ZONE).toString()))
				.andExpect(jsonPath("$.momentum.score").exists())
				.andExpect(jsonPath("$.momentum.streak").value(1))
				.andExpect(jsonPath("$.momentum.trend7d").exists())
				.andExpect(jsonPath("$.capacity.level").value("UNKNOWN"));
	}

	@Test
	void weekChangeComputedFromWeekAgoSnapshot() throws Exception {
		LocalDate today = LocalDate.now(ZONE);
		completeSessionOn(today.minusDays(7), 60);
		completeSessionOn(today, 120);

		mockMvc.perform(get("/api/v1/dashboard/today")
						.header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.momentum.weekChange").value(12));
	}

	@Test
	void todayTasksFilteredByScheduleAndStatus() throws Exception {
		LocalDate today = LocalDate.now(ZONE);
		createTask("Today", today.atTime(10, 0).atZone(ZONE).toInstant(), null);
		createTask("Tomorrow", today.plusDays(1).atTime(10, 0).atZone(ZONE).toInstant(), null);
		Task done = createTask("Done", today.atTime(9, 0).atZone(ZONE).toInstant(), null);
		done.complete();
		taskRepository.saveAndFlush(done);
		Task inProgress = createTask("Ongoing", null, null);
		inProgress.markInProgress();
		taskRepository.saveAndFlush(inProgress);

		mockMvc.perform(get("/api/v1/dashboard/today")
						.header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.todayTasks.length()").value(2));
	}

	@Test
	void activeSessionExposedWhenRunning() throws Exception {
		mockMvc.perform(post("/api/v1/work-sessions")
						.header("Authorization", "Bearer " + token)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{}"))
				.andExpect(status().isCreated());

		mockMvc.perform(get("/api/v1/dashboard/today")
						.header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.activeSession").exists())
				.andExpect(jsonPath("$.activeSession.startedAt").exists());
	}

	@Test
	void noActiveSessionIsNull() throws Exception {
		mockMvc.perform(get("/api/v1/dashboard/today")
						.header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.activeSession", org.hamcrest.Matchers.nullValue()));
	}

	private void completeSessionOn(LocalDate date, int minutes) {
		var start = date.atTime(10, 0).atZone(ZONE).toInstant();
		WorkSession session = new WorkSession(
				UUID.randomUUID(), user.getId(), null, start, TrackingMethod.TIMER);
		session.complete(start.plus(minutes, ChronoUnit.MINUTES), null);
		workSessionRepository.saveAndFlush(session);
	}

	private Task createTask(String title, java.time.Instant scheduledStart, java.time.Instant scheduledEnd) {
		return taskRepository.save(new Task(
				UUID.randomUUID(), user.getId(), null, title, null,
				TaskType.DEEP_WORK, 30, null, scheduledStart, scheduledEnd, TaskPriority.MEDIUM));
	}
}
