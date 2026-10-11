package com.sikich.pps.planning.ai.dto;

import java.time.LocalDate;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record NaturalLanguagePlanRequest(
		@NotBlank @Size(max = 2000) String text,
		@NotNull LocalDate date,
		@NotNull @Min(1) @Max(7) Integer horizonDays) {
}
