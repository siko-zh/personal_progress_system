package com.sikich.pps.planning.availability.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.UUID;

import com.sikich.pps.planning.availability.AvailabilitySource;
import com.sikich.pps.planning.availability.FixedCommitment;

public record FixedCommitmentResponse(
		UUID id,
		UUID userId,
		String title,
		LocalDate date,
		Integer dayOfWeek,
		LocalTime startTime,
		LocalTime endTime,
		AvailabilitySource source,
		boolean recurring,
		Instant createdAt,
		Instant updatedAt) {

	public static FixedCommitmentResponse from(FixedCommitment commitment) {
		return new FixedCommitmentResponse(
				commitment.getId(),
				commitment.getUserId(),
				commitment.getTitle(),
				commitment.getDate(),
				commitment.getDayOfWeek(),
				commitment.getStartTime(),
				commitment.getEndTime(),
				commitment.getSource(),
				commitment.isRecurring(),
				commitment.getCreatedAt(),
				commitment.getUpdatedAt());
	}
}
