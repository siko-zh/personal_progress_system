package com.sikich.pps.progress.dto;

import java.util.UUID;

import com.sikich.pps.tracking.habit.HabitEntryStatus;
import com.sikich.pps.tracking.habit.MeasurementType;

public record TodayHabitBlock(
		UUID id,
		UUID goalId,
		String goalTitle,
		UUID areaId,
		String areaTitle,
		String title,
		MeasurementType measurementType,
		Integer normalTarget,
		Integer minimumTarget,
		String targetUnit,
		int todayValue,
		HabitEntryStatus entryStatus,
		String skipReason) {
}
