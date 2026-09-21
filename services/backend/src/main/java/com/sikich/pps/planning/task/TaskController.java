package com.sikich.pps.planning.task;

import java.util.List;
import java.util.UUID;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.sikich.pps.planning.task.dto.CreateTaskRequest;
import com.sikich.pps.planning.task.dto.TaskResponse;
import com.sikich.pps.planning.task.dto.UpdateTaskRequest;
import com.sikich.pps.shared.security.CurrentUser;

@RestController
@RequestMapping("/api/v1/tasks")
public class TaskController {

	private final TaskService taskService;
	private final CurrentUser currentUser;

	public TaskController(TaskService taskService, CurrentUser currentUser) {
		this.taskService = taskService;
		this.currentUser = currentUser;
	}

	@GetMapping
	public List<TaskResponse> list(
			@RequestParam(required = false) TaskStatus status,
			@RequestParam(required = false) UUID areaId) {
		return taskService.listTasks(currentUser.id(), status, areaId);
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	public TaskResponse create(@Valid @RequestBody CreateTaskRequest request) {
		return taskService.createTask(currentUser.id(), request);
	}

	@GetMapping("/{id}")
	public TaskResponse get(@PathVariable UUID id) {
		return taskService.getTask(currentUser.id(), id);
	}

	@PatchMapping("/{id}")
	public TaskResponse update(@PathVariable UUID id, @Valid @RequestBody UpdateTaskRequest request) {
		return taskService.updateTask(currentUser.id(), id, request);
	}

	@DeleteMapping("/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void delete(@PathVariable UUID id, @RequestParam(defaultValue = "false") boolean hard) {
		taskService.deleteTask(currentUser.id(), id, hard);
	}
}
