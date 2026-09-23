package com.sikich.pps.analytics.weeklyreport.dto;

import java.time.LocalDate;

public record BestDay(
		LocalDate date,
		int workMinutes) {
}
