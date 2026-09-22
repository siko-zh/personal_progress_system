package com.sikich.pps.progress.momentum;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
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
import com.sikich.pps.support.AbstractIntegrationTest;
import com.sikich.pps.tracking.habit.FrequencyType;
import com.sikich.pps.tracking.habit.Habit;
import com.sikich.pps.tracking.habit.HabitEntryStatus;
import com.sikich.pps.tracking.habit.HabitEntry;
import com.sikich.pps.tracking.habit.HabitEntryRepository;
import com.sikich.pps.tracking.habit.HabitRepository;
import com.sikich.pps.tracking.habit.MeasurementType;
import com.sikich.pps.tracking.habit.TargetUnit;
import com.sikich.pps.tracking.worksession.TrackingMethod;
import com.sikich.pps.tracking.worksession.WorkSession;
import com.sikich.pps.tracking.worksession.WorkSessionRepository;

@Transactional
class MomentumSnapshotServiceTest extends AbstractIntegrationTest {

	private static final ZoneId ZONE = ZoneId.of("Europe/Prague");

	@Autowired
	private MomentumSnapshotService snapshotService;

	@Autowired
	private MomentumSnapshotRepository snapshotRepository;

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

	private User user;
	private Task task;
	private Habit habit;

	@BeforeEach
	void setupData() {
		user = userRepository.save(new User(
				UUID.randomUUID(),
				"momentum-" + UUID.randomUUID() + "@example.com",
				"hash",
				"Europe/Prague",
				"ru"));
		Goal goal = goalRepository.save(new Goal(
				UUID.randomUUID(), user.getId(), "Java Backend", null, GoalPriority.HIGH, null, null));
		Area area = areaRepository.save(new Area(UUID.randomUUID(), goal.getId(), "Spring", null, 1));
		task = taskRepository.save(new Task(
				UUID.randomUUID(), user.getId(), area.getId(), "Study", null,
				TaskType.DEEP_WORK, 90, null, null, null, TaskPriority.MEDIUM));
		habit = habitRepository.save(new Habit(
				UUID.randomUUID(), user.getId(), area.getId(), "Daily Java", null,
				MeasurementType.TIME, FrequencyType.DAILY, null,
				60, 20, TargetUnit.MINUTES, null, null, null));
	}

	@Test
	void computesSnapshotFromSeededDay() {
		LocalDate today = LocalDate.now(ZONE);
		completeSession(today.minusDays(1), 30);
		completeSession(today, 120);
		logEntry(today, HabitEntryStatus.DONE, 120);
		completeTaskToday();

		MomentumSnapshot snapshot = snapshotService.computeSnapshot(user.getId(), today);

		assertEquals(120, snapshot.getWorkMinutes());
		assertEquals(1, snapshot.getCompletedTasks());
		assertEquals(1, snapshot.getCompletedHabits());
		assertEquals(1, snapshot.getGoalCoverage());
		assertEquals(1, snapshot.getActiveGoals());
		assertEquals(64, snapshot.getScore());
		assertTrue(snapshot.isMinimumDayMaintained());
		assertEquals("1.0", snapshot.getAlgorithmVersion());
	}

	@Test
	void attributesSessionToStartDayInUserTimezone() {
		LocalDate today = LocalDate.now(ZONE);
		LocalDate yesterday = today.minusDays(1);

		var start = yesterday.atTime(23, 30).atZone(ZONE).toInstant();
		WorkSession session = new WorkSession(
				UUID.randomUUID(), user.getId(), task.getId(), start, TrackingMethod.TIMER);
		session.complete(start.plus(60, java.time.temporal.ChronoUnit.MINUTES), null);
		workSessionRepository.saveAndFlush(session);

		MomentumSnapshot yesterdaySnapshot = snapshotService.computeSnapshot(user.getId(), yesterday);
		MomentumSnapshot todaySnapshot = snapshotService.computeSnapshot(user.getId(), today);

		assertEquals(60, yesterdaySnapshot.getWorkMinutes());
		assertEquals(0, todaySnapshot.getWorkMinutes());
	}

	@Test
	void trendsAveragePreviousScores() {
		LocalDate today = LocalDate.now(ZONE);

		completeSession(today.minusDays(2), 240);
		snapshotService.computeSnapshot(user.getId(), today.minusDays(2));
		completeSession(today.minusDays(1), 120);
		snapshotService.computeSnapshot(user.getId(), today.minusDays(1));
		MomentumSnapshot snapshot = snapshotService.computeSnapshot(user.getId(), today);

		var scores = snapshotRepository
				.findAllByUserIdAndLocalDateBetweenOrderByLocalDateAsc(
						user.getId(), today.minusDays(2), today.minusDays(1))
				.stream()
				.mapToInt(MomentumSnapshot::getScore)
				.toArray();
		double expected = (scores[0] + scores[1] + snapshot.getScore()) / 3.0;

		assertEquals(expected, snapshot.getTrend7d(), 0.001);
		assertEquals(expected, snapshot.getTrend14d(), 0.001);
		assertEquals(expected, snapshot.getTrend30d(), 0.001);
	}

	@Test
	void computeIsIdempotent() {
		LocalDate today = LocalDate.now(ZONE);
		completeSession(today, 60);

		MomentumSnapshot first = snapshotService.computeSnapshot(user.getId(), today);
		MomentumSnapshot second = snapshotService.computeSnapshot(user.getId(), today);

		assertEquals(first.getId(), second.getId());
		assertEquals(1, snapshotRepository
				.findAllByUserIdAndLocalDateBetweenOrderByLocalDateAsc(userId(), today, today).size());
	}

	@Test
	void emptyDayScoresZero() {
		MomentumSnapshot snapshot = snapshotService.computeSnapshot(user.getId(), LocalDate.now(ZONE));

		assertEquals(0, snapshot.getScore());
		assertEquals(0.0, snapshot.getTrend7d(), 0.001);
		assertFalse(snapshot.isMinimumDayMaintained());
	}

	@Test
	void recoveryReflectsInactiveStreak() {
		LocalDate today = LocalDate.now(ZONE);
		completeSession(today.minusDays(3), 60);
		logEntry(today, HabitEntryStatus.DONE, 20);

		MomentumSnapshot snapshot = snapshotService.computeSnapshot(user.getId(), today);

		assertEquals(10, snapshot.getScore());
	}

	@Test
	void goalCoverageCountsDistinctGoals() {
		LocalDate today = LocalDate.now(ZONE);
		Goal secondGoal = goalRepository.save(new Goal(
				UUID.randomUUID(), user.getId(), "English", null, GoalPriority.MEDIUM, null, null));
		Area secondArea = areaRepository.save(new Area(UUID.randomUUID(), secondGoal.getId(), "Listening", null, 1));
		Task secondTask = taskRepository.save(new Task(
				UUID.randomUUID(), user.getId(), secondArea.getId(), "Listen", null,
				TaskType.LIGHT_WORK, 30, null, null, null, TaskPriority.MEDIUM));
		secondTask.complete();
		taskRepository.saveAndFlush(secondTask);
		task.complete();
		taskRepository.saveAndFlush(task);

		MomentumSnapshot snapshot = snapshotService.computeSnapshot(user.getId(), today);

		assertEquals(2, snapshot.getGoalCoverage());
		assertEquals(2, snapshot.getActiveGoals());
		assertEquals(2, snapshot.getCompletedTasks());
	}

	private void completeSession(LocalDate date, int minutes) {
		var start = date.atTime(10, 0).atZone(ZONE).toInstant();
		WorkSession session = new WorkSession(
				UUID.randomUUID(), user.getId(), task.getId(), start, TrackingMethod.TIMER);
		session.complete(start.plus(minutes, java.time.temporal.ChronoUnit.MINUTES), null);
		workSessionRepository.saveAndFlush(session);
	}

	private void logEntry(LocalDate date, HabitEntryStatus status, Integer value) {
		habitEntryRepository.saveAndFlush(new HabitEntry(
				UUID.randomUUID(), habit.getId(), user.getId(), date, status, value, null, null));
	}

	private void completeTaskToday() {
		task.complete();
		taskRepository.saveAndFlush(task);
	}

	private UUID userId() {
		return user.getId();
	}
}
