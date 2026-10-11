package com.sikich.pps.tracking.worksession.dto;

import java.time.Instant;
import java.util.UUID;

import com.sikich.pps.tracking.worksession.CompletionStatus;
import com.sikich.pps.tracking.worksession.FocusSessionMode;
import com.sikich.pps.tracking.worksession.FocusSessionPhase;
import com.sikich.pps.tracking.worksession.TrackingMethod;
import com.sikich.pps.tracking.worksession.WorkSession;

public record WorkSessionResponse(
		UUID id,
		UUID userId,
		UUID taskId,
		UUID habitId,
		String title,
		Instant startedAt,
		Instant endedAt,
		Integer durationMinutes,
		FocusSessionMode focusMode,
		Integer plannedMinutes,
		int focusMinutes,
		int shortBreakMinutes,
		int longBreakMinutes,
		int cyclesBeforeLongBreak,
		FocusSessionPhase currentPhase,
		Instant phaseStartedAt,
		int phaseElapsedSeconds,
		int focusedSeconds,
		int completedFocusCycles,
		Instant pausedAt,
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
				session.getTitle(),
				session.getStartedAt(),
				session.getEndedAt(),
				session.getDurationMinutes(),
				session.getFocusMode(),
				session.getPlannedMinutes(),
				session.getFocusMinutes(),
				session.getShortBreakMinutes(),
				session.getLongBreakMinutes(),
				session.getCyclesBeforeLongBreak(),
				session.getCurrentPhase(),
				session.getPhaseStartedAt(),
				session.getPhaseElapsedSeconds(),
				session.getFocusedSeconds(),
				session.getCompletedFocusCycles(),
				session.getPausedAt(),
				session.getTrackingMethod(),
				session.getResultNote(),
				session.getStatus(),
				session.getCreatedAt());
	}
}
