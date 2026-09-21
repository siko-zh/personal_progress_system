package com.sikich.pps.tracking.worksession;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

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

@Transactional
class WorkSessionRepositoryTest extends AbstractIntegrationTest {

	@Autowired
	private WorkSessionRepository workSessionRepository;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private TaskRepository taskRepository;

	@Test
	void savesRunningTimerSession() {
		Fixtures fixtures = fixtures();

		WorkSession saved = workSessionRepository.saveAndFlush(new WorkSession(
				UUID.randomUUID(), fixtures.userId(), fixtures.taskId(), Instant.now(), TrackingMethod.TIMER));

		WorkSession found = workSessionRepository.findById(saved.getId()).orElseThrow();

		assertEquals(CompletionStatus.RUNNING, found.getStatus());
		assertEquals(TrackingMethod.TIMER, found.getTrackingMethod());
		assertNull(found.getDurationMinutes());
	}

	@Test
	void findsActiveSessionOfUser() {
		Fixtures fixtures = fixtures();

		WorkSession active = workSessionRepository.saveAndFlush(new WorkSession(
				UUID.randomUUID(), fixtures.userId(), fixtures.taskId(), Instant.now(), TrackingMethod.TIMER));

		assertTrue(workSessionRepository.findByUserIdAndStatus(fixtures.userId(), CompletionStatus.RUNNING)
				.map(session -> session.getId().equals(active.getId()))
				.orElse(false));
	}

	@Test
	void timerCompletionComputesDurationFromStartAndEnd() {
		Fixtures fixtures = fixtures();
		Instant startedAt = Instant.now().minus(90, ChronoUnit.MINUTES);

		WorkSession session = new WorkSession(
				UUID.randomUUID(), fixtures.userId(), fixtures.taskId(), startedAt, TrackingMethod.TIMER);
		session.complete(startedAt.plus(90, ChronoUnit.MINUTES), "Kafka consumer implemented");
		workSessionRepository.saveAndFlush(session);

		WorkSession found = workSessionRepository.findById(session.getId()).orElseThrow();

		assertEquals(CompletionStatus.COMPLETED, found.getStatus());
		assertEquals(90, found.getDurationMinutes());
		assertEquals("Kafka consumer implemented", found.getResultNote());
	}

	@Test
	void completionRejectsInvertedEnd() {
		Fixtures fixtures = fixtures();
		WorkSession session = new WorkSession(
				UUID.randomUUID(), fixtures.userId(), fixtures.taskId(), Instant.now(), TrackingMethod.TIMER);

		assertThrows(IllegalArgumentException.class,
				() -> session.complete(session.getStartedAt().minusSeconds(60), null));
	}

	@Test
	void manualCompletionSetsEndFromDuration() {
		Fixtures fixtures = fixtures();
		Instant startedAt = Instant.now().minus(60, ChronoUnit.MINUTES);

		WorkSession session = new WorkSession(
				UUID.randomUUID(), fixtures.userId(), null, startedAt, TrackingMethod.MANUAL);
		session.completeManual(startedAt, 60, "Java study");
		workSessionRepository.saveAndFlush(session);

		WorkSession found = workSessionRepository.findById(session.getId()).orElseThrow();

		assertEquals(60, found.getDurationMinutes());
		assertEquals(startedAt.plus(60, ChronoUnit.MINUTES), found.getEndedAt());
		assertNull(found.getTaskId());
	}

	@Test
	void findsSessionsInTimeWindow() {
		Fixtures fixtures = fixtures();
		Instant base = Instant.now().minus(10, ChronoUnit.DAYS);

		WorkSession inside = new WorkSession(
				UUID.randomUUID(), fixtures.userId(), fixtures.taskId(), base, TrackingMethod.MANUAL);
		inside.completeManual(base, 30, null);
		workSessionRepository.saveAndFlush(inside);

		WorkSession outside = new WorkSession(
				UUID.randomUUID(), fixtures.userId(), fixtures.taskId(),
				base.minus(30, ChronoUnit.DAYS), TrackingMethod.MANUAL);
		outside.completeManual(base.minus(30, ChronoUnit.DAYS), 30, null);
		workSessionRepository.saveAndFlush(outside);

		var window = workSessionRepository.findAllByUserIdAndStartedAtBetweenOrderByStartedAtAsc(
				fixtures.userId(), base.minus(1, ChronoUnit.DAYS), base.plus(1, ChronoUnit.DAYS));

		assertEquals(1, window.size());
		assertEquals(inside.getId(), window.get(0).getId());
	}

	@Test
	void abandoningSessionMarksItAbandoned() {
		Fixtures fixtures = fixtures();

		WorkSession session = new WorkSession(
				UUID.randomUUID(), fixtures.userId(), fixtures.taskId(), Instant.now(), TrackingMethod.TIMER);
		session.abandon();
		workSessionRepository.saveAndFlush(session);

		assertEquals(CompletionStatus.ABANDONED,
				workSessionRepository.findById(session.getId()).orElseThrow().getStatus());
	}

	private Fixtures fixtures() {
		UUID userId = userRepository.save(new User(
				UUID.randomUUID(),
				"session-" + UUID.randomUUID() + "@example.com",
				"hash",
				"Europe/Prague",
				"ru")).getId();
		UUID taskId = taskRepository.save(new Task(
				UUID.randomUUID(),
				userId,
				null,
				"Kafka consumer",
				null,
				TaskType.DEEP_WORK,
				90,
				20,
				null,
				null,
				TaskPriority.HIGH)).getId();
		return new Fixtures(userId, taskId);
	}

	private record Fixtures(UUID userId, UUID taskId) {
	}
}
