package com.sikich.pps.analytics.dto;

public record WeeklyRhythm(
		int activeDays,
		int periodDays,
		int scheduledBlocks,
		int completedBlocks,
		int missedBlocks) {
}
