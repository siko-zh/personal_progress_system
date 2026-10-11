package com.sikich.pps.planning.calendar.dto;

import java.time.LocalTime;

public record CalendarFreeWindow(LocalTime startTime, LocalTime endTime, int durationMinutes,
		boolean preferred) {
}
