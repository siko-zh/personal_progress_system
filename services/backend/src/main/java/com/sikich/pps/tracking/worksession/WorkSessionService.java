package com.sikich.pps.tracking.worksession;

import java.time.Instant;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.planning.task.Task;
import com.sikich.pps.planning.task.TaskNotFoundException;
import com.sikich.pps.planning.task.TaskRepository;
import com.sikich.pps.tracking.worksession.dto.CompleteSessionRequest;
import com.sikich.pps.tracking.worksession.dto.StartSessionRequest;
import com.sikich.pps.tracking.worksession.dto.WorkSessionResponse;

@Service
@Transactional
public class WorkSessionService {

	private final WorkSessionRepository workSessionRepository;
	private final TaskRepository taskRepository;

	public WorkSessionService(WorkSessionRepository workSessionRepository, TaskRepository taskRepository) {
		this.workSessionRepository = workSessionRepository;
		this.taskRepository = taskRepository;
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

		WorkSession session = new WorkSession(
				UUID.randomUUID(), userId, taskId, Instant.now(), TrackingMethod.TIMER);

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

	public void abandonSession(UUID userId, UUID id) {
		WorkSession session = workSessionRepository.findByIdAndUserId(id, userId)
				.orElseThrow(() -> new SessionNotFoundException(id));

		if (session.getStatus() != CompletionStatus.RUNNING) {
			throw new SessionNotActiveException(id);
		}

		session.abandon();
		workSessionRepository.save(session);
	}
}
