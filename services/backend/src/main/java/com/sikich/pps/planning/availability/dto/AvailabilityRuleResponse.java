package com.sikich.pps.planning.availability.dto;

import java.time.Instant;
import java.time.LocalTime;
import java.util.UUID;

import com.sikich.pps.planning.availability.AvailabilityKind;
import com.sikich.pps.planning.availability.AvailabilityRule;
import com.sikich.pps.planning.availability.AvailabilitySource;

public record AvailabilityRuleResponse(
		UUID id,
		UUID userId,
		int dayOfWeek,
		LocalTime startTime,
		LocalTime endTime,
		AvailabilityKind kind,
		AvailabilitySource source,
		boolean active,
		Instant createdAt,
		Instant updatedAt) {

	public static AvailabilityRuleResponse from(AvailabilityRule rule) {
		return new AvailabilityRuleResponse(
				rule.getId(),
				rule.getUserId(),
				rule.getDayOfWeek(),
				rule.getStartTime(),
				rule.getEndTime(),
				rule.getKind(),
				rule.getSource(),
				rule.isActive(),
				rule.getCreatedAt(),
				rule.getUpdatedAt());
	}
}
