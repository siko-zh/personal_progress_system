package com.sikich.pps.planning.ai.dto;

import java.util.List;
import java.util.UUID;

import com.sikich.pps.tracking.habit.FrequencyType;
import com.sikich.pps.tracking.habit.MeasurementType;
import com.sikich.pps.tracking.habit.TargetUnit;

public record HabitProposalResponse(
		String title,
		MeasurementType measurementType,
		FrequencyType frequencyType,
		Integer frequencyValue,
		Integer normalTarget,
		Integer minimumTarget,
		TargetUnit targetUnit,
		UUID areaId,
		String areaTitle,
		String suggestedAreaTitle,
		List<String> warnings) {
}
