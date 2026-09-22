package com.sikich.pps.planning.ai.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record HabitProposalRequest(
		@NotBlank @Size(max = 2000) String text) {
}
