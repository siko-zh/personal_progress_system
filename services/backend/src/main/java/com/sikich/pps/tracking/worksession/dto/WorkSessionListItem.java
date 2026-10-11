package com.sikich.pps.tracking.worksession.dto;

import java.time.Instant;
import java.util.UUID;

import com.sikich.pps.tracking.worksession.CompletionStatus;
import com.sikich.pps.tracking.worksession.FocusSessionMode;
import com.sikich.pps.tracking.worksession.TrackingMethod;
import com.sikich.pps.tracking.worksession.WorkSession;

public record WorkSessionListItem(
		UUID id,
		UUID taskId,
		String taskTitle,
		UUID habitId,
		String habitTitle,
		String title,
		UUID goalId,
		String goalTitle,
		Instant startedAt,
		Instant endedAt,
		Integer durationMinutes,
		FocusSessionMode focusMode,
		int completedFocusCycles,
		TrackingMethod trackingMethod,
		String resultNote,
		CompletionStatus status,
		Instant createdAt) {

	public static WorkSessionListItem from(WorkSession session, String taskTitle,
			String habitTitle, UUID goalId, String goalTitle) {
		return new WorkSessionListItem(
				session.getId(),
				session.getTaskId(),
				taskTitle,
				session.getHabitId(),
				habitTitle,
				session.getTitle(),
				goalId,
				goalTitle,
				session.getStartedAt(),
				session.getEndedAt(),
				session.getDurationMinutes(),
				session.getFocusMode(),
				session.getCompletedFocusCycles(),
				session.getTrackingMethod(),
				session.getResultNote(),
				session.getStatus(),
				session.getCreatedAt());
	}
}
