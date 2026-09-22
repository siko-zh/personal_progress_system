package com.sikich.pps.planning.ai.dto;

import java.time.LocalDate;
import java.util.UUID;

import jakarta.validation.constraints.NotNull;

public record CreatePlanProposalRequest(
		@NotNull UUID habitId,
		LocalDate weekStart) {
}
