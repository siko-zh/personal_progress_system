package com.sikich.pps.planning.ai;

import java.util.List;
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

import com.sikich.pps.planning.ai.dto.AcceptPlanProposalRequest;
import com.sikich.pps.planning.ai.dto.CreatePlanProposalRequest;
import com.sikich.pps.planning.ai.dto.PlanProposalResponse;
import com.sikich.pps.shared.security.CurrentUser;

@RestController
@RequestMapping("/api/v1/planning/proposals")
public class PlanProposalController {

	private final PlanProposalService planProposalService;
	private final CurrentUser currentUser;

	public PlanProposalController(PlanProposalService planProposalService, CurrentUser currentUser) {
		this.planProposalService = planProposalService;
		this.currentUser = currentUser;
	}

	@GetMapping
	public List<PlanProposalResponse> list(@RequestParam(required = false) ProposalStatus status) {
		return planProposalService.listProposals(currentUser.id(), status);
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	public PlanProposalResponse create(@Valid @RequestBody CreatePlanProposalRequest request) {
		return planProposalService.createProposal(currentUser.id(), request);
	}

	@PostMapping("/{id}/accept")
	public PlanProposalResponse accept(
			@PathVariable UUID id,
			@Valid @RequestBody AcceptPlanProposalRequest request) {
		return planProposalService.acceptProposal(currentUser.id(), id, request);
	}

	@PostMapping("/{id}/reject")
	public PlanProposalResponse reject(@PathVariable UUID id) {
		return planProposalService.rejectProposal(currentUser.id(), id);
	}
}
