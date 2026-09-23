package com.sikich.pps.analytics.dto;

public record SkipReasonStat(
		String reason,
		String label,
		int count) {
}
