package com.sikich.pps.planning.availability.dto;

import java.time.LocalTime;

import com.sikich.pps.planning.availability.AvailabilityKind;
import com.sikich.pps.planning.availability.AvailabilitySource;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public record CreateAvailabilityRuleRequest(
		@NotNull @Min(1) @Max(7) Integer dayOfWeek,
		@NotNull LocalTime startTime,
		@NotNull LocalTime endTime,
		@NotNull AvailabilityKind kind,
		AvailabilitySource source) {
}
