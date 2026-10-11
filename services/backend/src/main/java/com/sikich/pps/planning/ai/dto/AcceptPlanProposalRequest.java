package com.sikich.pps.planning.ai.dto;

import java.util.List;
import java.util.UUID;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

public record AcceptPlanProposalRequest(
		@NotEmpty List<@NotNull UUID> slotIds,
		List<@Valid PlanSlotOverride> slotOverrides) {

	public AcceptPlanProposalRequest {
		slotOverrides = slotOverrides == null ? List.of() : List.copyOf(slotOverrides);
	}
}
