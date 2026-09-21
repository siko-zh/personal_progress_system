package com.sikich.pps.planning.availability.dto;

import java.time.LocalDate;
import java.time.LocalTime;

import com.sikich.pps.planning.availability.AvailabilitySource;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record CreateFixedCommitmentRequest(
		@NotBlank @Size(max = 255) String title,
		LocalDate date,
		@Min(1) @Max(7) Integer dayOfWeek,
		@NotNull LocalTime startTime,
		@NotNull LocalTime endTime,
		AvailabilitySource source) {
}
