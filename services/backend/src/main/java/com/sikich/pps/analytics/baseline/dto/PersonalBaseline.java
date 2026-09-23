package com.sikich.pps.analytics.baseline.dto;

public record PersonalBaseline(
		int periodDays,
		int activeDays,
		double avgDailyMinutes,
		int totalMinutes) {
}
