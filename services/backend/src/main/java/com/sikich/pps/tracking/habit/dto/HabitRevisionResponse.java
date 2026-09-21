package com.sikich.pps.tracking.habit.dto;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import com.sikich.pps.tracking.habit.HabitRevision;
import com.sikich.pps.tracking.habit.RevisionSource;

public record HabitRevisionResponse(
		UUID id,
		UUID habitId,
		int version,
		List<String> changedFields,
		Map<String, Object> previousValues,
		Map<String, Object> newValues,
		RevisionSource source,
		Instant createdAt) {

	public static HabitRevisionResponse from(HabitRevision revision) {
		return new HabitRevisionResponse(
				revision.getId(),
				revision.getHabitId(),
				revision.getVersion(),
				revision.getChangedFields(),
				revision.getPreviousValues(),
				revision.getNewValues(),
				revision.getSource(),
				revision.getCreatedAt());
	}
}
