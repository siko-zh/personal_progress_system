package com.sikich.pps.planning.calendar.dto;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.UUID;

import jakarta.validation.constraints.NotNull;

public record ScheduleActionRequest(UUID taskId, UUID habitId, @NotNull LocalDate date,
		@NotNull LocalTime startTime, @NotNull LocalTime endTime, TargetVersion targetVersion) {
}
