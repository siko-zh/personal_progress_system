package com.sikich.pps.tracking.habit.dto;

import java.time.Instant;
import java.util.UUID;

import com.sikich.pps.tracking.habit.FrequencyType;
import com.sikich.pps.tracking.habit.Habit;
import com.sikich.pps.tracking.habit.HabitPriority;
import com.sikich.pps.tracking.habit.MeasurementType;
import com.sikich.pps.tracking.habit.TargetUnit;

public record HabitResponse(
		UUID id,
		UUID userId,
		UUID goalId,
		UUID areaId,
		String title,
		String description,
		MeasurementType measurementType,
		FrequencyType frequencyType,
		String frequencyConfig,
		Integer normalTarget,
		Integer minimumTarget,
		TargetUnit targetUnit,
		String preferredTimeWindows,
		String avoidTimeWindows,
		HabitPriority priority,
		boolean active,
		Instant createdAt,
		Instant updatedAt) {

	public static HabitResponse from(Habit habit) {
		return new HabitResponse(
				habit.getId(),
				habit.getUserId(),
				habit.getGoalId(),
				habit.getAreaId(),
				habit.getTitle(),
				habit.getDescription(),
				habit.getMeasurementType(),
				habit.getFrequencyType(),
				habit.getFrequencyConfig(),
				habit.getNormalTarget(),
				habit.getMinimumTarget(),
				habit.getTargetUnit(),
				habit.getPreferredTimeWindows(),
				habit.getAvoidTimeWindows(),
				habit.getPriority(),
				habit.isActive(),
				habit.getCreatedAt(),
				habit.getUpdatedAt());
	}
}
