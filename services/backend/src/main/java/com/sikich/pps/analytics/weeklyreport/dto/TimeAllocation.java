package com.sikich.pps.analytics.weeklyreport.dto;

import java.util.UUID;

public record TimeAllocation(
		UUID areaId,
		String areaTitle,
		UUID goalId,
		String goalTitle,
		int workMinutes,
		int sessions,
		int tasksCompleted) {
}
