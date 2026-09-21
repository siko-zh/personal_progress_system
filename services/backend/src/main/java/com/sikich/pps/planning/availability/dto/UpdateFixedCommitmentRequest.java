package com.sikich.pps.planning.availability.dto;

import java.time.LocalDate;
import java.time.LocalTime;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

public record UpdateFixedCommitmentRequest(
		@Size(max = 255) String title,
		LocalDate date,
		@Min(1) @Max(7) Integer dayOfWeek,
		LocalTime startTime,
		LocalTime endTime) {
}
