package com.sikich.pps.tracking.habit;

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

import com.sikich.pps.shared.security.CurrentUser;
import com.sikich.pps.tracking.habit.dto.CreateHabitRequest;
import com.sikich.pps.tracking.habit.dto.HabitResponse;
import com.sikich.pps.tracking.habit.dto.HabitRevisionResponse;
import com.sikich.pps.tracking.habit.dto.UpdateHabitRequest;

@RestController
@RequestMapping("/api/v1/habits")
public class HabitController {

	private final HabitService habitService;
	private final CurrentUser currentUser;

	public HabitController(HabitService habitService, CurrentUser currentUser) {
		this.habitService = habitService;
		this.currentUser = currentUser;
	}

	@GetMapping
	public List<HabitResponse> list(
			@RequestParam(required = false) Boolean active,
			@RequestParam(required = false) UUID areaId,
			@RequestParam(required = false) UUID goalId) {
		return habitService.listHabits(currentUser.id(), active, areaId, goalId);
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	public HabitResponse create(@Valid @RequestBody CreateHabitRequest request) {
		return habitService.createHabit(currentUser.id(), request);
	}

	@GetMapping("/{id}")
	public HabitResponse get(@PathVariable UUID id) {
		return habitService.getHabit(currentUser.id(), id);
	}

	@PatchMapping("/{id}")
	public HabitResponse update(@PathVariable UUID id, @Valid @RequestBody UpdateHabitRequest request) {
		return habitService.updateHabit(currentUser.id(), id, request, RevisionSource.USER_UI);
	}

	@GetMapping("/{id}/revisions")
	public List<HabitRevisionResponse> listRevisions(@PathVariable UUID id) {
		return habitService.listRevisions(currentUser.id(), id);
	}

	@DeleteMapping("/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void delete(@PathVariable UUID id, @RequestParam(defaultValue = "false") boolean hard) {
		habitService.deleteHabit(currentUser.id(), id, hard);
	}
}
