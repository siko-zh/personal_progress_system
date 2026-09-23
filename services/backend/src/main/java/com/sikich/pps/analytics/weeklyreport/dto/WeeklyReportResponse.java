package com.sikich.pps.analytics.weeklyreport.dto;

import java.time.LocalDate;

public record WeeklyReportResponse(
		int weekNumber,
		int year,
		LocalDate from,
		LocalDate to,
		WeeklyTotals totals,
		WeeklyTotals previousTotals,
		Double workChangePercent) {
}
