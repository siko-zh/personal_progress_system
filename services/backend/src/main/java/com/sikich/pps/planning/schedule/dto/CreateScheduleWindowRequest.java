package com.sikich.pps.planning.schedule.dto;

import java.time.LocalTime;

import com.sikich.pps.planning.schedule.SchedulePriority;
import com.sikich.pps.planning.schedule.WindowType;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public record CreateScheduleWindowRequest(
		@NotNull @Min(1) @Max(7) Integer dayOfWeek,
		@NotNull LocalTime startTime,
		@NotNull LocalTime endTime,
		WindowType windowType,
		SchedulePriority priority) {
}
