package com.sikich.pps.progress.dto;

import java.time.Instant;
import java.util.UUID;

import com.sikich.pps.tracking.worksession.FocusSessionMode;
import com.sikich.pps.tracking.worksession.FocusSessionPhase;

public record ActiveSessionBlock(
		UUID id,
		UUID taskId,
		String taskTitle,
		UUID habitId,
		String habitTitle,
		String title,
		UUID goalId,
		String goalTitle,
		Integer plannedMinutes,
		Instant startedAt,
		FocusSessionMode focusMode,
		int focusMinutes,
		int shortBreakMinutes,
		int longBreakMinutes,
		int cyclesBeforeLongBreak,
		FocusSessionPhase currentPhase,
		Instant phaseStartedAt,
		int phaseElapsedSeconds,
		int focusedSeconds,
		int completedFocusCycles,
		Instant pausedAt) {
}
