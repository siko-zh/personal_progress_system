package com.sikich.pps.planning.availability.dto;

import java.time.LocalTime;

import com.sikich.pps.planning.availability.AvailabilityKind;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

public record UpdateAvailabilityRuleRequest(
		@Min(1) @Max(7) Integer dayOfWeek,
		LocalTime startTime,
		LocalTime endTime,
		AvailabilityKind kind,
		Boolean active) {
}
