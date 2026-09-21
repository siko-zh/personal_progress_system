package com.sikich.pps.planning.task;

import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.planning.area.AreaRepository;
import com.sikich.pps.planning.task.dto.CreateTaskRequest;
import com.sikich.pps.planning.task.dto.TaskResponse;
import com.sikich.pps.planning.task.dto.UpdateTaskRequest;

@Service
@Transactional
public class TaskService {

	private final TaskRepository taskRepository;
	private final AreaRepository areaRepository;

	public TaskService(TaskRepository taskRepository, AreaRepository areaRepository) {
		this.taskRepository = taskRepository;
		this.areaRepository = areaRepository;
	}

	@Transactional(readOnly = true)
	public List<TaskResponse> listTasks(UUID userId, TaskStatus status, UUID areaId) {
		List<Task> tasks;
		if (areaId != null) {
			requireAreaOfUser(areaId, userId);
			tasks = taskRepository.findAllByUserIdAndAreaIdOrderByCreatedAtDesc(userId, areaId);
		}
		else if (status != null) {
			tasks = taskRepository.findAllByUserIdAndStatusOrderByCreatedAtDesc(userId, status);
		}
		else {
			tasks = taskRepository.findAllByUserIdOrderByCreatedAtDesc(userId);
		}
		return tasks.stream().map(TaskResponse::from).toList();
	}

	public TaskResponse createTask(UUID userId, CreateTaskRequest request) {
		UUID areaId = request.areaId();
		if (areaId != null) {
			requireAreaOfUser(areaId, userId);
		}

		try {
			Task task = new Task(
					UUID.randomUUID(),
					userId,
					areaId,
					request.title().trim(),
					request.description(),
					request.taskType(),
					request.estimatedMinutes(),
					request.minimumMinutes(),
					request.scheduledStart(),
					request.scheduledEnd(),
					request.priority());

			return TaskResponse.from(taskRepository.save(task));
		}
		catch (IllegalArgumentException exception) {
			throw new InvalidTaskDataException(exception.getMessage());
		}
	}

	@Transactional(readOnly = true)
	public TaskResponse getTask(UUID userId, UUID id) {
		return TaskResponse.from(taskRepository.findByIdAndUserId(id, userId)
				.orElseThrow(() -> new TaskNotFoundException(id)));
	}

	public TaskResponse updateTask(UUID userId, UUID id, UpdateTaskRequest request) {
		Task task = taskRepository.findByIdAndUserId(id, userId)
				.orElseThrow(() -> new TaskNotFoundException(id));

		if (request.areaId() != null) {
			requireAreaOfUser(request.areaId(), userId);
		}

		try {
			task.update(
					request.title() != null ? request.title().trim() : null,
					request.description(),
					request.taskType(),
					request.estimatedMinutes(),
					request.minimumMinutes(),
					request.scheduledStart(),
					request.scheduledEnd(),
					request.priority(),
					request.status(),
					request.skipReason(),
					request.areaId());
		}
		catch (IllegalArgumentException exception) {
			throw new InvalidTaskDataException(exception.getMessage());
		}

		return TaskResponse.from(taskRepository.save(task));
	}

	public void deleteTask(UUID userId, UUID id, boolean hard) {
		Task task = taskRepository.findByIdAndUserId(id, userId)
				.orElseThrow(() -> new TaskNotFoundException(id));

		if (hard) {
			taskRepository.delete(task);
		}
		else {
			task.archive();
			taskRepository.save(task);
		}
	}

	private void requireAreaOfUser(UUID areaId, UUID userId) {
		areaRepository.findByIdAndUserId(areaId, userId)
				.orElseThrow(() -> new TaskNotFoundException(areaId));
	}
}
