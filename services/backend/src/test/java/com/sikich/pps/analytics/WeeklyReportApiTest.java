package com.sikich.pps.analytics;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.DayOfWeek;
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
import com.sikich.pps.planning.task.ScheduleSource;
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
class WeeklyReportApiTest extends AbstractIntegrationTest {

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

	private User user;
	private String token;
	private Task task;
	private Habit habit;

	@BeforeEach
	void setupData() {
		user = userRepository.save(new User(
				UUID.randomUUID(),
				"weekly-report-" + UUID.randomUUID() + "@example.com",
				"hash",
				"Europe/Prague",
				"ru"));
		token = jwtTokenService.createAccessToken(user);

		Goal goal = goalRepository.save(new Goal(
				UUID.randomUUID(), user.getId(), "Java Backend", null, GoalPriority.HIGH, null, null));
		Area area = areaRepository.save(new Area(UUID.randomUUID(), goal.getId(), "Spring", null, 1));
		task = taskRepository.save(new Task(
				UUID.randomUUID(), user.getId(), area.getId(), "Study", null,
				TaskType.DEEP_WORK, 60, null, null, null, TaskPriority.MEDIUM));
		habit = habitRepository.save(new Habit(
				UUID.randomUUID(), user.getId(), area.getId(), "Daily", null,
				MeasurementType.TIME, FrequencyType.DAILY, null,
				30, null, TargetUnit.MINUTES, null, null, null));
	}

	@Test
	void unauthenticatedRequestIsRejected() throws Exception {
		mockMvc.perform(get("/api/v1/analytics/weekly"))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void fullWeeklyReport() throws Exception {
		LocalDate monday = LocalDate.now(ZONE).with(DayOfWeek.MONDAY);
		for (int i = 0; i < 20; i++) {
			completeSessionOn(monday, 14, 120, i == 0 ? "Kafka consumer" : null);
		}
		for (int i = 0; i < 20; i++) {
			completeSessionOn(monday.plusDays(2), 10, 60, null);
		}
		completeTaskOn(monday);
		habitEntryRepository.save(new HabitEntry(
				UUID.randomUUID(), habit.getId(), user.getId(), monday,
				HabitEntryStatus.DONE, 30, null, null));

		mockMvc.perform(get("/api/v1/analytics/weekly")
						.header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.from").value(monday.toString()))
				.andExpect(jsonPath("$.totals.workMinutes").value(3600))
				.andExpect(jsonPath("$.totals.sessions").value(40))
				.andExpect(jsonPath("$.totals.tasksCompleted").value(1))
				.andExpect(jsonPath("$.totals.habitsLogged").value(1))
				.andExpect(jsonPath("$.byArea.length()").value(1))
				.andExpect(jsonPath("$.byArea[0].areaTitle").value("Spring"))
				.andExpect(jsonPath("$.bestDay.date").value(monday.toString()))
				.andExpect(jsonPath("$.bestTime.startTime").value("13:00:00"))
				.andExpect(jsonPath("$.rhythm.activeDays").value(2))
				.andExpect(jsonPath("$.rhythm.periodDays").value(7))
				.andExpect(jsonPath("$.rhythm.scheduledBlocks").value(0))
				.andExpect(jsonPath("$.realResults[0]").value("Kafka consumer"))
				.andExpect(jsonPath("$.patterns.length()").value(2))
				.andExpect(jsonPath("$.patterns[0].condition").value("weekday_MONDAY"))
				.andExpect(jsonPath("$.baseline.activeDays").exists())
				.andExpect(jsonPath("$.recommendations").isArray());
	}

	@Test
	void emptyWeekRecommendsMinimumDay() throws Exception {
		mockMvc.perform(get("/api/v1/analytics/weekly")
						.header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.totals.sessions").value(0))
				.andExpect(jsonPath("$.patterns.length()").value(0))
				.andExpect(jsonPath("$.recommendations.length()").value(1))
				.andExpect(jsonPath("$.recommendations[0]").value(
						"No sessions logged — start with a 20-minute minimum day."));
	}

	@Test
	void downWeekRecommendsRecovery() throws Exception {
		LocalDate monday = LocalDate.now(ZONE).with(DayOfWeek.MONDAY);
		completeSessionOn(monday.minusDays(2), 10, 200, null);
		completeSessionOn(monday, 10, 60, null);

		mockMvc.perform(get("/api/v1/analytics/weekly")
						.header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.workChangePercent").value(-70.0));
	}

	@Test
	void weeklyRhythmCountsCompletedAndMissedScheduledBlocks() throws Exception {
		LocalDate previousMonday = LocalDate.now(ZONE).with(DayOfWeek.MONDAY).minusWeeks(1);
		Task completed = scheduledTask(previousMonday, 9, "Completed block");
		completed.complete();
		taskRepository.save(completed);
		Task skipped = scheduledTask(previousMonday.plusDays(1), 9, "Skipped block");
		skipped.skip(com.sikich.pps.tracking.skipreason.SkipReason.NO_TIME);
		taskRepository.save(skipped);
		taskRepository.save(scheduledTask(previousMonday.plusDays(2), 9, "Overdue block"));

		mockMvc.perform(get("/api/v1/analytics/weekly?weekOffset=-1")
					.header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.rhythm.scheduledBlocks").value(3))
				.andExpect(jsonPath("$.rhythm.completedBlocks").value(1))
				.andExpect(jsonPath("$.rhythm.missedBlocks").value(2));
	}

	private Task scheduledTask(LocalDate date, int hour, String title) {
		var start = date.atTime(hour, 0).atZone(ZONE).toInstant();
		return new Task(
				UUID.randomUUID(), user.getId(), null, null, title, null,
				TaskType.DEEP_WORK, 60, 20, start, start.plus(60, ChronoUnit.MINUTES),
				TaskPriority.MEDIUM, ScheduleSource.MANUAL);
	}

	private void completeSessionOn(LocalDate date, int hour, int minutes, String note) {
		var start = date.atTime(hour, 0).atZone(ZONE).toInstant();
		WorkSession session = new WorkSession(
				UUID.randomUUID(), user.getId(), task.getId(), start, TrackingMethod.TIMER);
		session.complete(start.plus(minutes, ChronoUnit.MINUTES), note);
		workSessionRepository.saveAndFlush(session);
	}

	private void completeTaskOn(LocalDate date) {
		var completedAt = date.atTime(12, 0).atZone(ZONE).toInstant();
		task.complete();
		taskRepository.saveAndFlush(task);
		entityManager.flush();
		jdbcTemplate.update(
				"update tasks set completed_at = ? where id = ?",
				completedAt.atZone(ZONE).toOffsetDateTime(),
				task.getId());
		entityManager.clear();
	}

	@Autowired
	private org.springframework.jdbc.core.JdbcTemplate jdbcTemplate;

	@Autowired
	private jakarta.persistence.EntityManager entityManager;
}
