package com.sikich.pps.tracking.habit.dto;

import com.sikich.pps.tracking.habit.HabitEntryStatus;
import com.sikich.pps.tracking.skipreason.SkipReason;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

public record HabitEntryRequest(
		@NotNull HabitEntryStatus status,
		@PositiveOrZero Integer value,
		@Size(max = 2000) String note,
		SkipReason skipReason) {
}
