package com.sikich.pps.planning.task;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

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
import com.sikich.pps.support.AbstractIntegrationTest;

import jakarta.persistence.EntityManager;

@Transactional
class TaskRepositoryTest extends AbstractIntegrationTest {

	@Autowired
	private TaskRepository taskRepository;

	@Autowired
	private AreaRepository areaRepository;

	@Autowired
	private GoalRepository goalRepository;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private EntityManager entityManager;

	@Test
	void savesTaskWithDefaultsAndDistinguishesMinimumFromNormal() {
		UUID userId = createUser();
		Area area = createArea(userId);

		Instant now = Instant.now().truncatedTo(ChronoUnit.SECONDS);
		Instant later = now.plus(90, ChronoUnit.MINUTES);

		Task task = taskRepository.saveAndFlush(new Task(
				UUID.randomUUID(),
				userId,
				area.getId(),
				"Implement Kafka consumer",
				"Handle partition offsets and error handling",
				TaskType.DEEP_WORK,
				90,
				20,
				now,
				later,
				TaskPriority.HIGH));

		Task found = taskRepository.findById(task.getId()).orElseThrow();

		assertEquals("Implement Kafka consumer", found.getTitle());
		assertEquals(TaskStatus.TODO, found.getStatus());
		assertEquals(TaskPriority.HIGH, found.getPriority());
		assertEquals(TaskType.DEEP_WORK, found.getTaskType());
		assertEquals(90, found.getEstimatedMinutes());
		assertEquals(20, found.getMinimumMinutes());
		// Acceptance criterion: minimum is distinct and not treated as normal target
		assertNotEquals(found.getMinimumMinutes(), found.getEstimatedMinutes());
		assertEquals(userId, found.getUserId());
		assertEquals(area.getId(), found.getAreaId());
	}

	@Test
	void rejectsMinimumMinutesGreaterThanEstimated() {
		UUID userId = createUser();
		assertThrows(IllegalArgumentException.class, () -> new Task(
				UUID.randomUUID(),
				userId,
				null,
				"Invalid task",
				null,
				TaskType.LIGHT_WORK,
				30,
				45, // minimum > estimated
				null,
				null,
				TaskPriority.MEDIUM));
	}

	@Test
	void rejectsScheduledEndBeforeStart() {
		UUID userId = createUser();
		Instant start = Instant.now();
		Instant end = start.minus(10, ChronoUnit.MINUTES);

		assertThrows(IllegalArgumentException.class, () -> new Task(
				UUID.randomUUID(),
				userId,
				null,
				"Invalid schedule",
				null,
				TaskType.LIGHT_WORK,
				30,
				null,
				start,
				end,
				TaskPriority.MEDIUM));
	}

	@Test
	void filtersByUserStatusAndArea() {
		UUID user1 = createUser();
		UUID user2 = createUser();
		Area area1 = createArea(user1);
		Area area2 = createArea(user1);

		Task task1 = taskRepository.saveAndFlush(new Task(
				UUID.randomUUID(), user1, area1.getId(), "Task 1", null, TaskType.DEEP_WORK,
				60, 20, null, null, TaskPriority.HIGH));
		Task task2 = taskRepository.saveAndFlush(new Task(
				UUID.randomUUID(), user1, area2.getId(), "Task 2", null, TaskType.LIGHT_WORK,
				30, null, null, null, TaskPriority.LOW));
		taskRepository.saveAndFlush(new Task(
				UUID.randomUUID(), user2, null, "User 2 Task", null, TaskType.ROUTINE,
				15, null, null, null, TaskPriority.LOW));

		assertEquals(2, taskRepository.findAllByUserIdOrderByCreatedAtDesc(user1).size());
		assertEquals(1, taskRepository.findAllByUserIdAndAreaIdOrderByCreatedAtDesc(user1, area1.getId()).size());

		task1.complete();
		taskRepository.saveAndFlush(task1);

		List<Task> completed = taskRepository.findAllByUserIdAndStatusOrderByCreatedAtDesc(user1, TaskStatus.COMPLETED);
		assertEquals(1, completed.size());
		assertNotNull(completed.getFirst().getCompletedAt());

		List<Task> todo = taskRepository.findAllByUserIdAndStatusOrderByCreatedAtDesc(user1, TaskStatus.TODO);
		assertEquals(1, todo.size());
		assertEquals("Task 2", todo.getFirst().getTitle());
	}

	@Test
	void findsTasksInScheduledWindow() {
		UUID userId = createUser();
		Instant base = Instant.now().truncatedTo(ChronoUnit.HOURS);

		taskRepository.saveAndFlush(new Task(
				UUID.randomUUID(), userId, null, "Morning task", null, TaskType.DEEP_WORK,
				60, null, base.plus(2, ChronoUnit.HOURS), base.plus(3, ChronoUnit.HOURS), TaskPriority.HIGH));
		taskRepository.saveAndFlush(new Task(
				UUID.randomUUID(), userId, null, "Evening task", null, TaskType.LIGHT_WORK,
				30, null, base.plus(10, ChronoUnit.HOURS), base.plus(11, ChronoUnit.HOURS), TaskPriority.LOW));

		List<Task> morningWindow = taskRepository.findAllByUserIdAndScheduledStartBetweenOrderByScheduledStartAsc(
				userId, base.plus(1, ChronoUnit.HOURS), base.plus(4, ChronoUnit.HOURS));

		assertEquals(1, morningWindow.size());
		assertEquals("Morning task", morningWindow.getFirst().getTitle());
	}

	@Test
	void cascadesDeletionWhenAreaDeleted() {
		UUID userId = createUser();
		Area area = createArea(userId);

		Task task = taskRepository.saveAndFlush(new Task(
				UUID.randomUUID(), userId, area.getId(), "Area task", null, TaskType.DEEP_WORK,
				45, null, null, null, TaskPriority.MEDIUM));

		areaRepository.delete(area);
		areaRepository.flush();
		entityManager.clear();

		assertTrue(taskRepository.findById(task.getId()).isEmpty());
	}

	private UUID createUser() {
		return userRepository.save(new User(
				UUID.randomUUID(),
				"task-" + UUID.randomUUID() + "@example.com",
				"hash",
				"Europe/Prague",
				"ru")).getId();
	}

	private Area createArea(UUID userId) {
		Goal goal = goalRepository.saveAndFlush(new Goal(
				UUID.randomUUID(),
				userId,
				"Goal for area",
				null,
				GoalPriority.HIGH,
				LocalDate.of(2026, 1, 1),
				LocalDate.of(2026, 12, 31)));

		return areaRepository.saveAndFlush(new Area(
				UUID.randomUUID(),
				goal.getId(),
				"Area for task",
				null,
				1));
	}
}
