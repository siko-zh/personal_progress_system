package com.sikich.pps.planning.calendar;

import java.time.LocalDate;
import java.util.UUID;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.sikich.pps.planning.calendar.dto.PlanningCalendarResponse;
import com.sikich.pps.planning.calendar.dto.ScheduleActionRequest;
import com.sikich.pps.planning.task.dto.TaskResponse;
import com.sikich.pps.shared.security.CurrentUser;

@RestController
@RequestMapping("/api/v1/planning")
public class PlanningCalendarController {

	private final PlanningCalendarService calendarService;
	private final CurrentUser currentUser;

	public PlanningCalendarController(PlanningCalendarService calendarService, CurrentUser currentUser) {
		this.calendarService = calendarService;
		this.currentUser = currentUser;
	}

	@GetMapping("/calendar")
	public PlanningCalendarResponse calendar(@RequestParam LocalDate from, @RequestParam LocalDate to) {
		return calendarService.calendar(currentUser.id(), from, to);
	}

	@PostMapping("/schedule")
	@ResponseStatus(HttpStatus.CREATED)
	public TaskResponse schedule(@Valid @RequestBody ScheduleActionRequest request) {
		return calendarService.schedule(currentUser.id(), request);
	}

	@PostMapping("/tasks/{taskId}/unschedule")
	public TaskResponse unschedule(@PathVariable UUID taskId) {
		return calendarService.unschedule(currentUser.id(), taskId);
	}
}
