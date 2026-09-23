package com.sikich.pps.tracking.worksession.dto;

import java.time.Instant;
import java.util.UUID;

import com.sikich.pps.tracking.worksession.CompletionStatus;
import com.sikich.pps.tracking.worksession.TrackingMethod;
import com.sikich.pps.tracking.worksession.WorkSession;

public record WorkSessionResponse(
		UUID id,
		UUID userId,
		UUID taskId,
		UUID habitId,
		Instant startedAt,
		Instant endedAt,
		Integer durationMinutes,
		TrackingMethod trackingMethod,
		String resultNote,
		CompletionStatus status,
		Instant createdAt) {

	public static WorkSessionResponse from(WorkSession session) {
		return new WorkSessionResponse(
				session.getId(),
				session.getUserId(),
				session.getTaskId(),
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
