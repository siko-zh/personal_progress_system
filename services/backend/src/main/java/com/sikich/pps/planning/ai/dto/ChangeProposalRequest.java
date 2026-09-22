package com.sikich.pps.planning.ai.dto;

import java.util.UUID;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record ChangeProposalRequest(
		@NotBlank String targetEntity,
		@NotNull UUID entityId,
		@NotBlank @Size(max = 2000) String text) {
}
