package com.sikich.pps.progress.streak;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.annotation.Transactional;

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
import com.sikich.pps.tracking.habit.HabitEntryStatus;
import com.sikich.pps.tracking.habit.HabitEntryRepository;
import com.sikich.pps.tracking.habit.HabitRepository;
import com.sikich.pps.tracking.habit.MeasurementType;
import com.sikich.pps.tracking.habit.TargetUnit;
import com.sikich.pps.tracking.worksession.TrackingMethod;
import com.sikich.pps.tracking.worksession.WorkSession;
import com.sikich.pps.tracking.worksession.WorkSessionRepository;

@Transactional
class StreakServiceTest extends AbstractIntegrationTest {

	private static final ZoneId ZONE = ZoneId.of("Europe/Prague");

	@Autowired
	private StreakService streakService;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private WorkSessionRepository workSessionRepository;

	@Autowired
	private TaskRepository taskRepository;

	@Autowired
	private HabitEntryRepository habitEntryRepository;

	@Autowired
	private HabitRepository habitRepository;

	private User user;

	@BeforeEach
	void setupData() {
		user = userRepository.save(new User(
				UUID.randomUUID(),
				"streak-" + UUID.randomUUID() + "@example.com",
				"hash",
				"Europe/Prague",
				"ru"));
	}

	@Test
	void threeDayRunCountsThree() {
		LocalDate today = LocalDate.now(ZONE);
		completeSessionOn(today, 60);
		completeSessionOn(today.minusDays(1), 60);
		completeSessionOn(today.minusDays(2), 60);

		assertEquals(3, streakService.currentStreak(user.getId(), today));
	}

	@Test
	void missResetsStreakToZero() {
		LocalDate today = LocalDate.now(ZONE);
		completeSessionOn(today.minusDays(2), 60);

		assertEquals(0, streakService.currentStreak(user.getId(), today));
	}

	@Test
	void resumeAfterMissStartsFromOne() {
		LocalDate today = LocalDate.now(ZONE);
		completeSessionOn(today.minusDays(3), 60);
		completeSessionOn(today, 60);

		assertEquals(1, streakService.currentStreak(user.getId(), today));
	}

	@Test
	void habitOnlyDayCountsAsActive() {
		LocalDate today = LocalDate.now(ZONE);
		Habit habit = habitRepository.save(new Habit(
				UUID.randomUUID(), user.getId(), null, "Daily", null,
				MeasurementType.TIME, FrequencyType.DAILY, null,
				30, null, TargetUnit.MINUTES, null, null, null));
		habitEntryRepository.saveAndFlush(new HabitEntry(
				UUID.randomUUID(), habit.getId(), user.getId(), today,
				HabitEntryStatus.DONE, 30, null, null));

		assertEquals(1, streakService.currentStreak(user.getId(), today));
	}

	@Test
	void completedTaskDayCountsAsActive() {
		LocalDate today = LocalDate.now(ZONE);
		Task task = taskRepository.save(new Task(
				UUID.randomUUID(), user.getId(), null, "Done", null,
				TaskType.DEEP_WORK, 30, null, null, null, TaskPriority.MEDIUM));
		task.complete();
		taskRepository.saveAndFlush(task);

		assertEquals(1, streakService.currentStreak(user.getId(), today));
	}

	@Test
	void emptyHistoryScoresZero() {
		assertEquals(0, streakService.currentStreak(user.getId(), LocalDate.now(ZONE)));
	}

	private void completeSessionOn(LocalDate date, int minutes) {
		var start = date.atTime(10, 0).atZone(ZONE).toInstant();
		WorkSession session = new WorkSession(
				UUID.randomUUID(), user.getId(), null, start, TrackingMethod.TIMER);
		session.complete(start.plus(minutes, ChronoUnit.MINUTES), null);
		workSessionRepository.saveAndFlush(session);
	}
}
