package com.sikich.pps.analytics.weeklyreport;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertNull;

import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.analytics.weeklyreport.dto.WeeklyReportResponse;
import com.sikich.pps.identity.user.User;
import com.sikich.pps.identity.user.UserRepository;
import com.sikich.pps.planning.task.Task;
import com.sikich.pps.planning.task.TaskPriority;
import com.sikich.pps.planning.task.TaskRepository;
import com.sikich.pps.planning.task.TaskType;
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

@Transactional
class WeeklyReportServiceTest extends AbstractIntegrationTest {

	private static final ZoneId ZONE = ZoneId.of("Europe/Prague");

	@Autowired
	private WeeklyReportService weeklyReportService;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private TaskRepository taskRepository;

	@Autowired
	private WorkSessionRepository workSessionRepository;

	@Autowired
	private HabitRepository habitRepository;

	@Autowired
	private HabitEntryRepository habitEntryRepository;

	private User user;
	private Task task;
	private Habit habit;

	@BeforeEach
	void setupData() {
		user = userRepository.save(new User(
				UUID.randomUUID(),
				"weekly-" + UUID.randomUUID() + "@example.com",
				"hash",
				"Europe/Prague",
				"ru"));
		task = taskRepository.save(new Task(
				UUID.randomUUID(), user.getId(), null, "Study", null,
				TaskType.DEEP_WORK, 60, null, null, null, TaskPriority.MEDIUM));
		habit = habitRepository.save(new Habit(
				UUID.randomUUID(), user.getId(), null, "Daily", null,
				MeasurementType.TIME, FrequencyType.DAILY, null,
				30, null, TargetUnit.MINUTES, null, null, null));
	}

	@Test
	void aggregatesCurrentWeekWithComparison() {
		LocalDate monday = LocalDate.now(ZONE).with(java.time.DayOfWeek.MONDAY);
		completeSessionOn(monday, 90);
		completeSessionOn(monday.plusDays(1), 30);
		completeTaskOn(monday);
		logEntry(monday, HabitEntryStatus.DONE);

		completeSessionOn(monday.minusDays(2), 60);

		WeeklyReportResponse report = weeklyReportService.report(user.getId(), 0);

		assertEquals(monday, report.from());
		assertEquals(monday.plusDays(6), report.to());
		assertEquals(120, report.totals().workMinutes());
		assertEquals(2, report.totals().sessions());
		assertEquals(1, report.totals().tasksCompleted());
		assertEquals(1, report.totals().habitsLogged());
		assertEquals(60, report.previousTotals().workMinutes());
		assertEquals(100.0, report.workChangePercent(), 0.001);
	}

	@Test
	void changePercentIsNullWithoutPreviousActivity() {
		LocalDate monday = LocalDate.now(ZONE).with(java.time.DayOfWeek.MONDAY);
		completeSessionOn(monday, 60);

		WeeklyReportResponse report = weeklyReportService.report(user.getId(), 0);

		assertEquals(60, report.totals().workMinutes());
		assertEquals(0, report.previousTotals().workMinutes());
		assertNull(report.workChangePercent());
	}

	@Test
	void emptyWeekScoresZero() {
		WeeklyReportResponse report = weeklyReportService.report(user.getId(), 0);

		assertEquals(0, report.totals().workMinutes());
		assertEquals(0, report.totals().sessions());
		assertNull(report.workChangePercent());
	}

	@Test
	void weekOffsetSelectsPreviousWeek() {
		LocalDate monday = LocalDate.now(ZONE).with(java.time.DayOfWeek.MONDAY);
		completeSessionOn(monday.minusDays(1), 45);

		WeeklyReportResponse report = weeklyReportService.report(user.getId(), -1);

		assertEquals(monday.minusDays(7), report.from());
		assertEquals(45, report.totals().workMinutes());
	}

	@Test
	void bestDayFindsMaxWorkDay() {
		LocalDate monday = LocalDate.now(ZONE).with(java.time.DayOfWeek.MONDAY);
		completeSessionOn(monday, 60);
		completeSessionOn(monday.plusDays(1), 150);
		completeSessionOn(monday.plusDays(2), 30);

		var best = weeklyReportService.bestDay(user.getId(), monday, monday.plusDays(6));

		assertEquals(monday.plusDays(1), best.date());
		assertEquals(150, best.workMinutes());
	}

	@Test
	void bestDayTieBreaksToEarliest() {
		LocalDate monday = LocalDate.now(ZONE).with(java.time.DayOfWeek.MONDAY);
		completeSessionOn(monday, 60);
		completeSessionOn(monday.plusDays(2), 60);

		var best = weeklyReportService.bestDay(user.getId(), monday, monday.plusDays(6));

		assertEquals(monday, best.date());
	}

	@Test
	void bestDayIsNullWithoutActivity() {
		LocalDate monday = LocalDate.now(ZONE).with(java.time.DayOfWeek.MONDAY);

		assertNull(weeklyReportService.bestDay(user.getId(), monday, monday.plusDays(6)));
	}

	@Test
	void bestTimeFindsBusiestThreeHours() {
		LocalDate monday = LocalDate.now(ZONE).with(java.time.DayOfWeek.MONDAY);
		completeSessionAt(monday, 13, 0, 60);
		completeSessionAt(monday, 14, 30, 60);
		completeSessionAt(monday.plusDays(1), 9, 0, 60);
		completeSessionAt(monday.plusDays(2), 15, 0, 30);

		var best = weeklyReportService.bestTime(user.getId(), monday, monday.plusDays(6));

		assertEquals(java.time.LocalTime.of(13, 0), best.startTime());
		assertEquals(java.time.LocalTime.of(16, 0), best.endTime());
		assertEquals(150, best.workMinutes());
	}

	@Test
	void bestTimeIsNullWithoutActivity() {
		LocalDate monday = LocalDate.now(ZONE).with(java.time.DayOfWeek.MONDAY);

		assertNull(weeklyReportService.bestTime(user.getId(), monday, monday.plusDays(6)));
	}

	private void completeSessionOn(LocalDate date, int minutes) {
		var start = date.atTime(10, 0).atZone(ZONE).toInstant();
		WorkSession session = new WorkSession(
				UUID.randomUUID(), user.getId(), task.getId(), start, TrackingMethod.TIMER);
		session.complete(start.plus(minutes, ChronoUnit.MINUTES), null);
		workSessionRepository.saveAndFlush(session);
	}

	private void completeSessionAt(LocalDate date, int hour, int minute, int durationMinutes) {
		var start = date.atTime(hour, minute).atZone(ZONE).toInstant();
		WorkSession session = new WorkSession(
				UUID.randomUUID(), user.getId(), task.getId(), start, TrackingMethod.TIMER);
		session.complete(start.plus(durationMinutes, ChronoUnit.MINUTES), null);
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

	private void logEntry(LocalDate date, HabitEntryStatus status) {
		habitEntryRepository.saveAndFlush(new HabitEntry(
				UUID.randomUUID(), habit.getId(), user.getId(), date, status, 30, null, null));
	}

	@Autowired
	private org.springframework.jdbc.core.JdbcTemplate jdbcTemplate;

	@Autowired
	private jakarta.persistence.EntityManager entityManager;
}
