package com.sikich.pps.planning.schedule;

import java.util.List;
import java.util.UUID;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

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

import com.sikich.pps.planning.schedule.dto.CreateScheduleWindowRequest;
import com.sikich.pps.planning.schedule.dto.ScheduleWindowResponse;
import com.sikich.pps.planning.schedule.dto.UpdateScheduleWindowRequest;
import com.sikich.pps.shared.security.CurrentUser;

@RestController
@RequestMapping("/api/v1/schedule")
public class ScheduleController {

	private final ScheduleWindowService scheduleWindowService;
	private final CurrentUser currentUser;

	public ScheduleController(ScheduleWindowService scheduleWindowService, CurrentUser currentUser) {
		this.scheduleWindowService = scheduleWindowService;
		this.currentUser = currentUser;
	}

	@GetMapping
	public List<ScheduleWindowResponse> list(
			@RequestParam(required = false) @Min(1) @Max(7) Integer dayOfWeek) {
		return scheduleWindowService.listWindows(currentUser.id(), dayOfWeek);
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	public ScheduleWindowResponse create(@Valid @RequestBody CreateScheduleWindowRequest request) {
		return scheduleWindowService.createWindow(currentUser.id(), request);
	}

	@GetMapping("/{id}")
	public ScheduleWindowResponse get(@PathVariable UUID id) {
		return scheduleWindowService.getWindow(currentUser.id(), id);
	}

	@PatchMapping("/{id}")
	public ScheduleWindowResponse update(
			@PathVariable UUID id,
			@Valid @RequestBody UpdateScheduleWindowRequest request) {
		return scheduleWindowService.updateWindow(currentUser.id(), id, request);
	}

	@DeleteMapping("/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void delete(@PathVariable UUID id) {
		scheduleWindowService.deleteWindow(currentUser.id(), id);
	}
}
