package com.sikich.pps.planning.ai.dto;

public record ProposedWindow(
		int dayOfWeek,
		String startTime,
		String endTime,
		String title) {
}
