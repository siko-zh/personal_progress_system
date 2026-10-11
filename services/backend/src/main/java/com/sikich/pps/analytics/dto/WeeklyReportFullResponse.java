package com.sikich.pps.analytics.dto;

import java.time.LocalDate;
import java.util.List;

import com.sikich.pps.analytics.baseline.dto.PersonalBaseline;
import com.sikich.pps.analytics.pattern.dto.PatternResponse;
import com.sikich.pps.analytics.weeklyreport.dto.BestDay;
import com.sikich.pps.analytics.weeklyreport.dto.BestTime;
import com.sikich.pps.analytics.weeklyreport.dto.TimeAllocation;
import com.sikich.pps.analytics.weeklyreport.dto.WeeklyTotals;

public record WeeklyReportFullResponse(
		int weekNumber,
		int year,
		LocalDate from,
		LocalDate to,
		WeeklyTotals totals,
		WeeklyTotals previousTotals,
		Double workChangePercent,
		List<TimeAllocation> byArea,
		BestDay bestDay,
		BestTime bestTime,
		WeeklyRhythm rhythm,
		List<String> realResults,
		List<PatternResponse> patterns,
		PersonalBaseline baseline,
		List<String> recommendations) {
}
