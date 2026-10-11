package com.sikich.pps.tracking.worksession.dto;

import java.util.UUID;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

import com.sikich.pps.tracking.worksession.FocusSessionMode;

public record StartSessionRequest(
		UUID taskId,
		UUID habitId,
		@Size(max = 255) String title,
		FocusSessionMode mode,
		@Min(1) @Max(1440) Integer plannedMinutes,
		@Min(1) @Max(180) Integer focusMinutes,
		@Min(1) @Max(60) Integer shortBreakMinutes,
		@Min(1) @Max(180) Integer longBreakMinutes,
		@Min(1) @Max(12) Integer cyclesBeforeLongBreak) {

	public StartSessionRequest(UUID taskId, UUID habitId) {
		this(taskId, habitId, null, null, null, null, null, null, null);
	}
}
