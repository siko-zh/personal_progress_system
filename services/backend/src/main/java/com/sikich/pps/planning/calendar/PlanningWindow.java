package com.sikich.pps.planning.calendar;

import java.time.LocalDate;
import java.time.LocalTime;

public record PlanningWindow(LocalDate date, LocalTime startTime, LocalTime endTime, boolean preferred) {

	public int durationMinutes() {
		return Math.toIntExact(java.time.Duration.between(startTime, endTime).toMinutes());
	}
}
