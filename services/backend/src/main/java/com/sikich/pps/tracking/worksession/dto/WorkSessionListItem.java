package com.sikich.pps.tracking.worksession.dto;

import java.time.Instant;
import java.util.UUID;

import com.sikich.pps.tracking.worksession.CompletionStatus;
import com.sikich.pps.tracking.worksession.TrackingMethod;
import com.sikich.pps.tracking.worksession.WorkSession;

public record WorkSessionListItem(
		UUID id,
		UUID taskId,
		String taskTitle,
		UUID habitId,
		Instant startedAt,
		Instant endedAt,
		Integer durationMinutes,
		TrackingMethod trackingMethod,
		String resultNote,
		CompletionStatus status,
		Instant createdAt) {

	public static WorkSessionListItem from(WorkSession session, String taskTitle) {
		return new WorkSessionListItem(
				session.getId(),
				session.getTaskId(),
				taskTitle,
				session.getHabitId(),
				session.getStartedAt(),
				session.getEndedAt(),
				session.getDurationMinutes(),
				session.getTrackingMethod(),
				session.getResultNote(),
				session.getStatus(),
				session.getCreatedAt());
	}
}
