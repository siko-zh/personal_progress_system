package com.sikich.pps.analytics.weeklyreport.dto;

public record WeeklyTotals(
		int workMinutes,
		int sessions,
		int tasksCompleted,
		int habitsLogged) {
}
