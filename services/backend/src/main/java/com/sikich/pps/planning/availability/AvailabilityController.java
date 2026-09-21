package com.sikich.pps.planning.availability;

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

import com.sikich.pps.planning.availability.dto.AvailabilityRuleResponse;
import com.sikich.pps.planning.availability.dto.CreateAvailabilityRuleRequest;
import com.sikich.pps.planning.availability.dto.CreateFixedCommitmentRequest;
import com.sikich.pps.planning.availability.dto.FixedCommitmentResponse;
import com.sikich.pps.planning.availability.dto.UpdateAvailabilityRuleRequest;
import com.sikich.pps.planning.availability.dto.UpdateFixedCommitmentRequest;
import com.sikich.pps.shared.security.CurrentUser;

@RestController
@RequestMapping("/api/v1/availability")
public class AvailabilityController {

	private final AvailabilityService availabilityService;
	private final CurrentUser currentUser;

	public AvailabilityController(AvailabilityService availabilityService, CurrentUser currentUser) {
		this.availabilityService = availabilityService;
		this.currentUser = currentUser;
	}

	@GetMapping("/rules")
	public List<AvailabilityRuleResponse> listRules(
			@RequestParam(required = false) Integer dayOfWeek,
			@RequestParam(required = false) Boolean active) {
		return availabilityService.listRules(currentUser.id(), dayOfWeek, active);
	}

	@PostMapping("/rules")
	@ResponseStatus(HttpStatus.CREATED)
	public AvailabilityRuleResponse createRule(@Valid @RequestBody CreateAvailabilityRuleRequest request) {
		return availabilityService.createRule(currentUser.id(), request);
	}

	@GetMapping("/rules/{id}")
	public AvailabilityRuleResponse getRule(@PathVariable UUID id) {
		return availabilityService.getRule(currentUser.id(), id);
	}

	@PatchMapping("/rules/{id}")
	public AvailabilityRuleResponse updateRule(
			@PathVariable UUID id,
			@Valid @RequestBody UpdateAvailabilityRuleRequest request) {
		return availabilityService.updateRule(currentUser.id(), id, request);
	}

	@DeleteMapping("/rules/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void deleteRule(@PathVariable UUID id) {
		availabilityService.deleteRule(currentUser.id(), id);
	}

	@GetMapping("/commitments")
	public List<FixedCommitmentResponse> listCommitments() {
		return availabilityService.listCommitments(currentUser.id());
	}

	@PostMapping("/commitments")
	@ResponseStatus(HttpStatus.CREATED)
	public FixedCommitmentResponse createCommitment(
			@Valid @RequestBody CreateFixedCommitmentRequest request) {
		return availabilityService.createCommitment(currentUser.id(), request);
	}

	@GetMapping("/commitments/{id}")
	public FixedCommitmentResponse getCommitment(@PathVariable UUID id) {
		return availabilityService.getCommitment(currentUser.id(), id);
	}

	@PatchMapping("/commitments/{id}")
	public FixedCommitmentResponse updateCommitment(
			@PathVariable UUID id,
			@Valid @RequestBody UpdateFixedCommitmentRequest request) {
		return availabilityService.updateCommitment(currentUser.id(), id, request);
	}

	@DeleteMapping("/commitments/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void deleteCommitment(@PathVariable UUID id) {
		availabilityService.deleteCommitment(currentUser.id(), id);
	}
}
