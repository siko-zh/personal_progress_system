package com.sikich.pps.progress.recovery;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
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
import com.sikich.pps.tracking.habit.FrequencyType;
import com.sikich.pps.tracking.habit.Habit;
import com.sikich.pps.tracking.habit.HabitEntry;
import com.sikich.pps.tracking.habit.HabitEntryRepository;
import com.sikich.pps.tracking.habit.HabitEntryStatus;
import com.sikich.pps.tracking.habit.HabitRepository;
import com.sikich.pps.tracking.habit.MeasurementType;
import com.sikich.pps.tracking.habit.TargetUnit;
import com.sikich.pps.tracking.skipreason.SkipReason;
import com.sikich.pps.tracking.worksession.TrackingMethod;
import com.sikich.pps.tracking.worksession.WorkSession;
import com.sikich.pps.tracking.worksession.WorkSessionRepository;

@AutoConfigureMockMvc
@Transactional
class RecoveryApiTest extends AbstractIntegrationTest {

	private static final ZoneId ZONE = ZoneId.of("Europe/Prague");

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
	private HabitRepository habitRepository;

	@Autowired
	private HabitEntryRepository habitEntryRepository;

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
				"recovery-" + UUID.randomUUID() + "@example.com",
				"hash",
				"Europe/Prague",
				"ru"));
		token = jwtTokenService.createAccessToken(user);
	}

	@Test
	void unauthenticatedRequestIsRejected() throws Exception {
		mockMvc.perform(get("/api/v1/recovery/status"))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void newUserWithoutHistoryIsNotInRecovery() throws Exception {
		mockMvc.perform(get("/api/v1/recovery/status")
						.header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.active").value(false))
				.andExpect(jsonPath("$.reasons.length()").value(0));
	}

	@Test
	void lowMomentumTriggersRecovery() throws Exception {
		LocalDate today = LocalDate.now(ZONE);
		for (int back = 10; back <= 19; back++) {
			completeSessionOn(today.minusDays(back), 10);
		}
		completeSessionOn(today.minusDays(2), 30);
		completeSessionOn(today.minusDays(1), 30);
		completeSessionOn(today, 30);

		mockMvc.perform(get("/api/v1/recovery/status")
						.header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.active").value(true))
				.andExpect(jsonPath("$.reasons[0]").value("LOW_MOMENTUM"));
	}

	@Test
	void belowBaselineTriggersRecovery() throws Exception {
		LocalDate today = LocalDate.now(ZONE);
		Goal[] goals = new Goal[2];
		for (int g = 0; g < 2; g++) {
			goals[g] = goalRepository.save(new Goal(
					UUID.randomUUID(), user.getId(), "Goal " + g, null, GoalPriority.HIGH, null, null));
		}
		for (int back = 8; back <= 15; back++) {
			completeSessionOn(today.minusDays(back), 300);
		}
		for (int back = 1; back <= 6; back++) {
			completeSessionOn(today.minusDays(back), 10);
		}
		for (int g = 0; g < 2; g++) {
			Area area = areaRepository.save(new Area(
					UUID.randomUUID(), goals[g].getId(), "Area " + g, null, 1));
			Task goalTask = taskRepository.save(new Task(
					UUID.randomUUID(), user.getId(), area.getId(), "Done " + g, null,
					TaskType.DEEP_WORK, 30, null, null, null, TaskPriority.MEDIUM));
			goalTask.complete();
			taskRepository.saveAndFlush(goalTask);
			backdateTaskCompletion(goalTask.getId(), today);
		}

		mockMvc.perform(get("/api/v1/recovery/status")
						.header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.active").value(true))
				.andExpect(jsonPath("$.reasons.length()").value(1))
				.andExpect(jsonPath("$.reasons[0]").value("BELOW_BASELINE"));
	}

	@Test
	void skippedTasksTriggerRecovery() throws Exception {
		LocalDate today = LocalDate.now(ZONE);
		Goal[] goals = new Goal[2];
		for (int g = 0; g < 2; g++) {
			goals[g] = goalRepository.save(new Goal(
					UUID.randomUUID(), user.getId(), "Goal " + g, null, GoalPriority.HIGH, null, null));
		}
		for (int back = 1; back <= 6; back++) {
			completeSessionOn(today.minusDays(back), 10);
		}
		for (int g = 0; g < 2; g++) {
			Area area = areaRepository.save(new Area(
					UUID.randomUUID(), goals[g].getId(), "Area " + g, null, 1));
			Task goalTask = taskRepository.save(new Task(
					UUID.randomUUID(), user.getId(), area.getId(), "Done " + g, null,
					TaskType.DEEP_WORK, 30, null, null, null, TaskPriority.MEDIUM));
			goalTask.complete();
			taskRepository.saveAndFlush(goalTask);
			backdateTaskCompletion(goalTask.getId(), today);
		}
		for (int i = 0; i < 3; i++) {
			Task task = taskRepository.save(new Task(
					UUID.randomUUID(), user.getId(), null, "Skipped " + i, null,
					TaskType.DEEP_WORK, 30, null, null, null, TaskPriority.MEDIUM));
			task.skip(SkipReason.NO_TIME);
			taskRepository.saveAndFlush(task);
		}

		mockMvc.perform(get("/api/v1/recovery/status")
						.header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.active").value(true))
				.andExpect(jsonPath("$.reasons.length()").value(1))
				.andExpect(jsonPath("$.reasons[0]").value("SKIPPED_TASKS"));
	}

	private void completeSessionOn(LocalDate date, int minutes) {
		var start = date.atTime(10, 0).atZone(ZONE).toInstant();
		WorkSession session = new WorkSession(
				UUID.randomUUID(), user.getId(), null, start, TrackingMethod.TIMER);
		session.complete(start.plus(minutes, ChronoUnit.MINUTES), null);
		workSessionRepository.saveAndFlush(session);
	}

	private void backdateTaskCompletion(UUID taskId, LocalDate date) {
		var completedAt = date.atTime(12, 0).atZone(ZONE).toInstant();
		entityManager.flush();
		jdbcTemplate.update(
				"update tasks set completed_at = ? where id = ?",
				completedAt.atZone(ZONE).toOffsetDateTime(),
				taskId);
		entityManager.clear();
	}

	@Test
	void minimumDayExitsRecovery() throws Exception {
		LocalDate today = LocalDate.now(ZONE);
		completeSessionOn(today.minusDays(2), 30);
		completeSessionOn(today.minusDays(1), 30);
		completeSessionOn(today, 30);

		mockMvc.perform(get("/api/v1/recovery/status")
						.header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.active").value(true));

		Habit habit = habitRepository.save(new Habit(
				UUID.randomUUID(), user.getId(), null, "Daily", null,
				MeasurementType.TIME, FrequencyType.DAILY, null,
				30, 10, TargetUnit.MINUTES, null, null, null));
		habitEntryRepository.saveAndFlush(new HabitEntry(
				UUID.randomUUID(), habit.getId(), user.getId(), today,
				HabitEntryStatus.DONE, 30, null, null));

		mockMvc.perform(get("/api/v1/recovery/status")
						.header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.active").value(false))
				.andExpect(jsonPath("$.reasons.length()").value(0));
	}

	@Autowired
	private org.springframework.jdbc.core.JdbcTemplate jdbcTemplate;

	@Autowired
	private jakarta.persistence.EntityManager entityManager;
}
