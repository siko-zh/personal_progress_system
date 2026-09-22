package com.sikich.pps.planning.ai.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import com.sikich.pps.planning.ai.ProposalStatus;

public record PlanProposalResponse(
		UUID id,
		UUID habitId,
		String habitTitle,
		LocalDate weekStart,
		LocalDate weekEnd,
		ProposalStatus status,
		Instant expiresAt,
		List<CandidateSlot> candidates,
		String explanation,
		List<String> warnings,
		Instant createdAt) {
}
