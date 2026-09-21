package com.sikich.pps.planning.schedule.dto;

import java.time.Instant;
import java.time.LocalTime;
import java.util.UUID;

import com.sikich.pps.planning.schedule.SchedulePriority;
import com.sikich.pps.planning.schedule.ScheduleWindow;
import com.sikich.pps.planning.schedule.WindowType;

public record ScheduleWindowResponse(
		UUID id,
		UUID userId,
		int dayOfWeek,
		LocalTime startTime,
		LocalTime endTime,
		WindowType windowType,
		SchedulePriority priority,
		Instant createdAt,
		Instant updatedAt) {

	public static ScheduleWindowResponse from(ScheduleWindow window) {
		return new ScheduleWindowResponse(
				window.getId(),
				window.getUserId(),
				window.getDayOfWeek(),
				window.getStartTime(),
				window.getEndTime(),
				window.getWindowType(),
				window.getPriority(),
				window.getCreatedAt(),
				window.getUpdatedAt());
	}
}
