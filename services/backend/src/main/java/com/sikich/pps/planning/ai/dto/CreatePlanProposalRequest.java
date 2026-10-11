package com.sikich.pps.planning.ai.dto;

import java.time.LocalDate;
import java.util.UUID;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

public record CreatePlanProposalRequest(
		@NotNull UUID habitId,
		LocalDate weekStart,
		@Min(1) @Max(7) Integer horizonDays) {
}
