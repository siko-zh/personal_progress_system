package com.sikich.pps.tracking.habit.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

import com.sikich.pps.tracking.habit.HabitEntry;
import com.sikich.pps.tracking.habit.HabitEntryStatus;
import com.sikich.pps.tracking.skipreason.SkipReason;

public record HabitEntryResponse(
		UUID id,
		UUID habitId,
		UUID userId,
		LocalDate localDate,
		HabitEntryStatus status,
		Integer value,
		String note,
		SkipReason skipReason,
		Instant createdAt) {

	public static HabitEntryResponse from(HabitEntry entry) {
		return new HabitEntryResponse(
				entry.getId(),
				entry.getHabitId(),
				entry.getUserId(),
				entry.getLocalDate(),
				entry.getStatus(),
				entry.getValue(),
				entry.getNote(),
				entry.getSkipReason(),
				entry.getCreatedAt());
	}
}
