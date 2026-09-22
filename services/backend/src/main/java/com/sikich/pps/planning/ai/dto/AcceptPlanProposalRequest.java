package com.sikich.pps.planning.ai.dto;

import java.util.List;
import java.util.UUID;

import jakarta.validation.constraints.NotEmpty;

public record AcceptPlanProposalRequest(
		@NotEmpty List<UUID> slotIds) {
}
