package com.sikich.pps.analytics.weeklyreport;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.analytics.weeklyreport.dto.TimeAllocation;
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
import com.sikich.pps.tracking.habit.HabitPriority;
import com.sikich.pps.tracking.habit.HabitRepository;
import com.sikich.pps.tracking.habit.MeasurementType;
import com.sikich.pps.tracking.habit.TargetUnit;
import com.sikich.pps.tracking.worksession.TrackingMethod;
import com.sikich.pps.tracking.worksession.WorkSession;
import com.sikich.pps.tracking.worksession.WorkSessionRepository;

@Transactional
class TimeAllocationServiceTest extends AbstractIntegrationTest {

	private static final ZoneId ZONE = ZoneId.of("Europe/Prague");

	@Autowired
	private TimeAllocationService allocationService;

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

	private User user;
	private Area area;
	private Task task;

	@BeforeEach
	void setupData() {
		user = userRepository.save(new User(
				UUID.randomUUID(),
				"allocation-" + UUID.randomUUID() + "@example.com",
				"hash",
				"Europe/Prague",
				"ru"));
		Goal goal = goalRepository.save(new Goal(
				UUID.randomUUID(), user.getId(), "Java Backend", null, GoalPriority.HIGH, null, null));
		area = areaRepository.save(new Area(UUID.randomUUID(), goal.getId(), "Spring", null, 1));
		task = taskRepository.save(new Task(
				UUID.randomUUID(), user.getId(), area.getId(), "Study", null,
				TaskType.DEEP_WORK, 60, null, null, null, TaskPriority.MEDIUM));
	}

	@Test
	void groupsWorkByAreaWithGoalContext() {
		LocalDate today = LocalDate.now(ZONE);
		completeSessionOn(today.minusDays(1), task.getId(), 90);
		completeSessionOn(today, task.getId(), 30);
		completeTask(task);

		List<TimeAllocation> allocations =
				allocationService.allocation(user.getId(), today.minusDays(7), today);

		assertEquals(1, allocations.size());
		TimeAllocation allocation = allocations.get(0);
		assertEquals(area.getId(), allocation.areaId());
		assertEquals("Spring", allocation.areaTitle());
		assertEquals("Java Backend", allocation.goalTitle());
		assertEquals(120, allocation.workMinutes());
		assertEquals(2, allocation.sessions());
		assertEquals(1, allocation.tasksCompleted());
	}

	@Test
	void unassignedActivityGoesToNullBucket() {
		LocalDate today = LocalDate.now(ZONE);
		completeSessionOn(today, null, 45);

		List<TimeAllocation> allocations =
				allocationService.allocation(user.getId(), today.minusDays(7), today);

		assertEquals(1, allocations.size());
		assertEquals(null, allocations.get(0).areaId());
		assertEquals(45, allocations.get(0).workMinutes());
	}

	@Test
	void ordersByWorkMinutesDescending() {
		LocalDate today = LocalDate.now(ZONE);
		Area secondArea = areaRepository.save(new Area(
				UUID.randomUUID(),
				goalRepository.save(new Goal(UUID.randomUUID(), user.getId(), "English",
						null, GoalPriority.MEDIUM, null, null)).getId(),
				"Listening", null, 1));
		Task secondTask = taskRepository.save(new Task(
				UUID.randomUUID(), user.getId(), secondArea.getId(), "Listen", null,
				TaskType.LIGHT_WORK, 30, null, null, null, TaskPriority.MEDIUM));
		completeSessionOn(today, task.getId(), 30);
		completeSessionOn(today, secondTask.getId(), 120);

		List<TimeAllocation> allocations =
				allocationService.allocation(user.getId(), today.minusDays(7), today);

		assertEquals(2, allocations.size());
		assertEquals(secondArea.getId(), allocations.get(0).areaId());
		assertEquals(area.getId(), allocations.get(1).areaId());
	}

	@Test
	void keepsDirectGoalHabitWorkInSeparateGoalBuckets() {
		LocalDate today = LocalDate.now(ZONE);
		Goal first = goalRepository.save(new Goal(
				UUID.randomUUID(), user.getId(), "Java", null, GoalPriority.HIGH, null, null));
		Goal second = goalRepository.save(new Goal(
				UUID.randomUUID(), user.getId(), "English", null, GoalPriority.MEDIUM, null, null));
		Habit firstHabit = directGoalHabit(first.getId(), "Java practice");
		Habit secondHabit = directGoalHabit(second.getId(), "English listening");
		completeHabitSessionOn(today, firstHabit.getId(), 40);
		completeHabitSessionOn(today, secondHabit.getId(), 20);

		List<TimeAllocation> allocations =
				allocationService.allocation(user.getId(), today.minusDays(7), today);

		assertEquals(2, allocations.size());
		assertEquals(first.getId(), allocations.get(0).goalId());
		assertEquals(40, allocations.get(0).workMinutes());
		assertEquals(second.getId(), allocations.get(1).goalId());
		assertEquals(20, allocations.get(1).workMinutes());
	}

	@Test
	void emptyRangeReturnsEmptyList() {
		LocalDate today = LocalDate.now(ZONE);

		assertEquals(0, allocationService.allocation(user.getId(), today.minusDays(7), today).size());
	}

	private void completeSessionOn(LocalDate date, UUID taskId, int minutes) {
		var start = date.atTime(10, 0).atZone(ZONE).toInstant();
		WorkSession session = new WorkSession(
				UUID.randomUUID(), user.getId(), taskId, start, TrackingMethod.TIMER);
		session.complete(start.plus(minutes, ChronoUnit.MINUTES), null);
		workSessionRepository.saveAndFlush(session);
	}

	private Habit directGoalHabit(UUID goalId, String title) {
		return habitRepository.save(new Habit(
				UUID.randomUUID(), user.getId(), goalId, null, title, null,
				MeasurementType.TIME, FrequencyType.DAILY, "{}", 30, 10,
				TargetUnit.MINUTES, "[]", "[]", HabitPriority.MEDIUM));
	}

	private void completeHabitSessionOn(LocalDate date, UUID habitId, int minutes) {
		var start = date.atTime(11, 0).atZone(ZONE).toInstant();
		WorkSession session = new WorkSession(
				UUID.randomUUID(), user.getId(), null, habitId, start, TrackingMethod.TIMER);
		session.complete(start.plus(minutes, ChronoUnit.MINUTES), null);
		workSessionRepository.saveAndFlush(session);
	}

	private void completeTask(Task taskToComplete) {
		taskToComplete.complete();
		taskRepository.saveAndFlush(taskToComplete);
	}
}
