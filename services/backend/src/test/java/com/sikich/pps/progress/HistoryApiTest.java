package com.sikich.pps.progress;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

import jakarta.persistence.EntityManager;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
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
import com.sikich.pps.tracking.worksession.TrackingMethod;
import com.sikich.pps.tracking.worksession.WorkSession;
import com.sikich.pps.tracking.worksession.WorkSessionRepository;

@AutoConfigureMockMvc
@Transactional
class HistoryApiTest extends AbstractIntegrationTest {

	private static final ZoneId ZONE = ZoneId.of("Europe/Prague");

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private GoalRepository goalRepository;

	@Autowired
	private AreaRepository areaRepository;

	@Autowired
	private TaskRepository taskRepository;

	@Autowired
	private WorkSessionRepository workSessionRepository;

	@Autowired
	private HabitRepository habitRepository;

	@Autowired
	private HabitEntryRepository habitEntryRepository;

	@Autowired
	private JwtTokenService jwtTokenService;

	@Autowired
	private JdbcTemplate jdbcTemplate;

	@Autowired
	private EntityManager entityManager;

	private User user;
	private String token;
	private Area area;
	private Task task;

	@BeforeEach
	void setupData() {
		user = userRepository.save(new User(
				UUID.randomUUID(),
				"history-" + UUID.randomUUID() + "@example.com",
				"hash",
				"Europe/Prague",
				"ru"));
		token = jwtTokenService.createAccessToken(user);

		Goal goal = goalRepository.save(new Goal(
				UUID.randomUUID(), user.getId(), "Java Backend", null, GoalPriority.HIGH, null, null));
		area = areaRepository.save(new Area(UUID.randomUUID(), goal.getId(), "Spring", null, 1));
		task = taskRepository.save(new Task(
				UUID.randomUUID(), user.getId(), area.getId(), "Study", null,
				TaskType.DEEP_WORK, 60, null, null, null, TaskPriority.MEDIUM));
		Habit habit = habitRepository.save(new Habit(
				UUID.randomUUID(), user.getId(), area.getId(), "Daily Java", null,
				MeasurementType.TIME, FrequencyType.DAILY, null,
				60, null, TargetUnit.MINUTES, null, null, null));
		habitEntryRepository.save(new HabitEntry(
				UUID.randomUUID(), habit.getId(), user.getId(), LocalDate.now(ZONE).minusDays(1),
				HabitEntryStatus.DONE, 60, null, null));
	}

	@Test
	void unauthenticatedRequestIsRejected() throws Exception {
		mockMvc.perform(get("/api/v1/progress/history"))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void historyAggregatesTotalsAndAreas() throws Exception {
		LocalDate today = LocalDate.now(ZONE);
		completeSessionOn(today.minusDays(2), task.getId(), 90, "Kafka consumer");
		completeSessionOn(today.minusDays(1), task.getId(), 60, null);
		completeSessionOn(today.minusDays(1), null, 30, null);
		completeTaskOn(task, today.minusDays(1));

		mockMvc.perform(get("/api/v1/progress/history")
						.header("Authorization", "Bearer " + token)
						.param("range", "THREE_MONTHS"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.range").value("THREE_MONTHS"))
				.andExpect(jsonPath("$.workMinutes").value(180))
				.andExpect(jsonPath("$.sessions").value(3))
				.andExpect(jsonPath("$.tasksCompleted").value(1))
				.andExpect(jsonPath("$.habitsLogged").value(1))
				.andExpect(jsonPath("$.resultsRecorded").value(1))
				.andExpect(jsonPath("$.byArea.length()").value(2))
				.andExpect(jsonPath("$.byArea[0].areaTitle").value("Spring"))
				.andExpect(jsonPath("$.byArea[0].workMinutes").value(150))
				.andExpect(jsonPath("$.byArea[0].sessions").value(2))
				.andExpect(jsonPath("$.byArea[0].tasksCompleted").value(1))
				.andExpect(jsonPath("$.byArea[1].areaId").doesNotExist());
	}

	@Test
	void baselineComparesHalves() throws Exception {
		LocalDate today = LocalDate.now(ZONE);
		completeSessionOn(today.minusDays(150), task.getId(), 60, null);
		completeSessionOn(today.minusDays(1), task.getId(), 120, null);

		mockMvc.perform(get("/api/v1/progress/history")
						.header("Authorization", "Bearer " + token)
						.param("range", "SIX_MONTHS"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.baseline.thenAvgMinutes").value(60.0))
				.andExpect(jsonPath("$.baseline.nowAvgMinutes").value(120.0));
	}

	@Test
	void rangeFiltersOldActivity() throws Exception {
		LocalDate today = LocalDate.now(ZONE);
		completeSessionOn(today.minusDays(200), task.getId(), 60, null);
		completeSessionOn(today.minusDays(1), task.getId(), 30, null);

		mockMvc.perform(get("/api/v1/progress/history")
						.header("Authorization", "Bearer " + token)
						.param("range", "THREE_MONTHS"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.workMinutes").value(30));
	}

	@Test
	void defaultRangeIsThreeMonths() throws Exception {
		mockMvc.perform(get("/api/v1/progress/history")
						.header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.range").value("THREE_MONTHS"));
	}

	private void completeSessionOn(LocalDate date, UUID taskId, int minutes, String note) {
		var start = date.atTime(10, 0).atZone(ZONE).toInstant();
		WorkSession session = new WorkSession(
				UUID.randomUUID(), user.getId(), taskId, start, TrackingMethod.TIMER);
		session.complete(start.plus(minutes, ChronoUnit.MINUTES), note);
		workSessionRepository.saveAndFlush(session);
	}

	private void completeTaskOn(Task taskToComplete, LocalDate date) {
		var completedAt = date.atTime(12, 0).atZone(ZONE).toInstant();
		taskToComplete.complete();
		taskRepository.saveAndFlush(taskToComplete);
		entityManager.flush();
		jdbcTemplate.update(
				"update tasks set completed_at = ? where id = ?",
				completedAt.atZone(ZONE).toOffsetDateTime(),
				taskToComplete.getId());
		entityManager.clear();
	}
}
