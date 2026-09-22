package com.sikich.pps.planning.ai.dto;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

import com.sikich.pps.planning.ai.ChangeProposal;
import com.sikich.pps.planning.ai.ChangeProposalStatus;

public record ChangeProposalResponse(
		UUID id,
		String targetEntity,
		UUID entityId,
		Map<String, Object> requestedChanges,
		Map<String, Object> validationResult,
		Map<String, Object> beforeSnapshot,
		Map<String, Object> afterSnapshot,
		ChangeProposalStatus status,
		Instant createdAt) {

	public static ChangeProposalResponse from(ChangeProposal proposal) {
		return new ChangeProposalResponse(
				proposal.getId(),
				proposal.getTargetEntity(),
				proposal.getEntityId(),
				proposal.getRequestedChanges(),
				proposal.getValidationResult(),
				proposal.getBeforeSnapshot(),
				proposal.getAfterSnapshot(),
				proposal.getStatus(),
				proposal.getCreatedAt());
	}
}
