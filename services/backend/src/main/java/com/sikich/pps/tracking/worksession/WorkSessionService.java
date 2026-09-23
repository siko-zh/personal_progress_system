package com.sikich.pps.tracking.worksession;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.planning.task.Task;
import com.sikich.pps.planning.task.TaskNotFoundException;
import com.sikich.pps.planning.task.TaskRepository;
import com.sikich.pps.tracking.habit.HabitNotFoundException;
import com.sikich.pps.tracking.habit.HabitRepository;
import com.sikich.pps.tracking.worksession.dto.CompleteSessionRequest;
import com.sikich.pps.tracking.worksession.dto.ManualSessionRequest;
import com.sikich.pps.tracking.worksession.dto.StartSessionRequest;
import com.sikich.pps.tracking.worksession.dto.WorkSessionListItem;
import com.sikich.pps.tracking.worksession.dto.WorkSessionResponse;

@Service
@Transactional
public class WorkSessionService {

	private final WorkSessionRepository workSessionRepository;
	private final TaskRepository taskRepository;
	private final HabitRepository habitRepository;

	public WorkSessionService(WorkSessionRepository workSessionRepository, TaskRepository taskRepository,
			HabitRepository habitRepository) {
		this.workSessionRepository = workSessionRepository;
		this.taskRepository = taskRepository;
		this.habitRepository = habitRepository;
	}

	public WorkSessionResponse startSession(UUID userId, StartSessionRequest request) {
		workSessionRepository.findByUserIdAndStatus(userId, CompletionStatus.RUNNING)
				.ifPresent(active -> {
					throw new SessionAlreadyActiveException();
				});

		UUID taskId = request.taskId();
		if (taskId != null) {
			taskRepository.findByIdAndUserId(taskId, userId)
					.orElseThrow(() -> new TaskNotFoundException(taskId));
		}
		UUID habitId = requireHabitOfUser(userId, request.habitId());

		WorkSession session = new WorkSession(
				UUID.randomUUID(), userId, taskId, habitId, Instant.now(), TrackingMethod.TIMER);

		return WorkSessionResponse.from(workSessionRepository.save(session));
	}

	public WorkSessionResponse completeSession(UUID userId, UUID id, CompleteSessionRequest request) {
		WorkSession session = workSessionRepository.findByIdAndUserId(id, userId)
				.orElseThrow(() -> new SessionNotFoundException(id));

		if (session.getStatus() != CompletionStatus.RUNNING) {
			throw new SessionNotActiveException(id);
		}

		try {
			session.complete(Instant.now(), request.resultNote());
		}
		catch (IllegalArgumentException exception) {
			throw new InvalidSessionDataException(exception.getMessage());
		}

		if (Boolean.TRUE.equals(request.completeTask()) && session.getTaskId() != null) {
			Task task = taskRepository.findByIdAndUserId(session.getTaskId(), userId)
					.orElseThrow(() -> new TaskNotFoundException(session.getTaskId()));
			task.complete();
			taskRepository.save(task);
		}

		return WorkSessionResponse.from(workSessionRepository.save(session));
	}

	@Transactional(readOnly = true)
	public List<WorkSessionListItem> listSessions(UUID userId, int limit) {
		int effectiveLimit = Math.min(200, Math.max(1, limit));
		List<WorkSession> sessions = workSessionRepository.findAllByUserIdOrderByStartedAtDesc(userId);
		Map<UUID, String> taskTitles = taskRepository.findAllByUserIdOrderByCreatedAtDesc(userId)
				.stream()
				.collect(Collectors.toMap(Task::getId, Task::getTitle, (first, second) -> first));
		return sessions.stream()
				.limit(effectiveLimit)
				.map(session -> WorkSessionListItem.from(session, taskTitles.get(session.getTaskId())))
				.toList();
	}

	public void abandonSession(UUID userId, UUID id) {		WorkSession session = workSessionRepository.findByIdAndUserId(id, userId)
				.orElseThrow(() -> new SessionNotFoundException(id));

		if (session.getStatus() != CompletionStatus.RUNNING) {
			throw new SessionNotActiveException(id);
		}

		session.abandon();
		workSessionRepository.save(session);
	}

	public WorkSessionResponse createManualSession(UUID userId, ManualSessionRequest request) {
		UUID taskId = request.taskId();
		if (taskId != null) {
			taskRepository.findByIdAndUserId(taskId, userId)
					.orElseThrow(() -> new TaskNotFoundException(taskId));
		}
		UUID habitId = requireHabitOfUser(userId, request.habitId());

		Instant startedAt = request.startedAt() != null
				? request.startedAt()
				: Instant.now().minus(request.durationMinutes(), ChronoUnit.MINUTES);
		if (startedAt.isAfter(Instant.now())) {
			throw new InvalidSessionDataException("Session cannot start in the future");
		}

		try {
			WorkSession session = new WorkSession(
					UUID.randomUUID(), userId, taskId, habitId, startedAt, TrackingMethod.MANUAL);
			session.completeManual(startedAt, request.durationMinutes(), request.resultNote());

			return WorkSessionResponse.from(workSessionRepository.save(session));
		}
		catch (IllegalArgumentException exception) {
			throw new InvalidSessionDataException(exception.getMessage());
		}
	}

	private UUID requireHabitOfUser(UUID userId, UUID habitId) {
		if (habitId == null) {
			return null;
		}
		habitRepository.findByIdAndUserId(habitId, userId)
				.orElseThrow(() -> new HabitNotFoundException(habitId));
		return habitId;
	}
}
