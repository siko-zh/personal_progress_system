package com.sikich.pps.planning.goal;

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

import com.sikich.pps.planning.goal.dto.CreateGoalRequest;
import com.sikich.pps.planning.goal.dto.GoalResponse;
import com.sikich.pps.planning.goal.dto.UpdateGoalRequest;
import com.sikich.pps.shared.security.CurrentUser;

@RestController
@RequestMapping("/api/v1/goals")
public class GoalController {

	private final GoalService goalService;
	private final CurrentUser currentUser;

	public GoalController(GoalService goalService, CurrentUser currentUser) {
		this.goalService = goalService;
		this.currentUser = currentUser;
	}

	@GetMapping
	public List<GoalResponse> list(@RequestParam(required = false) GoalStatus status) {
		return goalService.listGoals(currentUser.id(), status);
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	public GoalResponse create(@Valid @RequestBody CreateGoalRequest request) {
		return goalService.createGoal(currentUser.id(), request);
	}

	@GetMapping("/{id}")
	public GoalResponse get(@PathVariable UUID id) {
		return goalService.getGoal(currentUser.id(), id);
	}

	@PatchMapping("/{id}")
	public GoalResponse update(@PathVariable UUID id, @Valid @RequestBody UpdateGoalRequest request) {
		return goalService.updateGoal(currentUser.id(), id, request);
	}

	@DeleteMapping("/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void delete(@PathVariable UUID id, @RequestParam(defaultValue = "false") boolean hard) {
		goalService.deleteGoal(currentUser.id(), id, hard);
	}
}
