package com.sikich.pps.tracking.habit.dto;

import java.util.UUID;

import com.sikich.pps.tracking.habit.FrequencyType;
import com.sikich.pps.tracking.habit.HabitPriority;
import com.sikich.pps.tracking.habit.MeasurementType;
import com.sikich.pps.tracking.habit.TargetUnit;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public record CreateHabitRequest(
		@NotBlank @Size(max = 255) String title,
		@Size(max = 2000) String description,
		UUID goalId,
		UUID areaId,
		MeasurementType measurementType,
		FrequencyType frequencyType,
		String frequencyConfig,
		@Positive Integer normalTarget,
		@Positive Integer minimumTarget,
		TargetUnit targetUnit,
		String preferredTimeWindows,
		String avoidTimeWindows,
		HabitPriority priority) {
}
