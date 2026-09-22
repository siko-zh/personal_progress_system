package com.sikich.pps.planning.ai.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AvailabilityParseRequest(
		@NotBlank @Size(max = 4000) String text) {
}
