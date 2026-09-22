package com.sikich.pps.progress.dto;

import java.time.LocalDate;

public record MomentumDetailResponse(
		LocalDate date,
		int score,
		int weekChange,
		int streak,
		double trend7d,
		double trend14d,
		double trend30d,
		MomentumBreakdown breakdown,
		boolean minimumDayMaintained,
		String algorithmVersion) {
}
