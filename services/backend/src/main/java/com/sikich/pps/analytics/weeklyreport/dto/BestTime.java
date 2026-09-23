package com.sikich.pps.analytics.weeklyreport.dto;

import java.time.LocalTime;

public record BestTime(
		LocalTime startTime,
		LocalTime endTime,
		int workMinutes) {
}
