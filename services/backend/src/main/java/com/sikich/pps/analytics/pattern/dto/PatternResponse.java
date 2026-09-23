package com.sikich.pps.analytics.pattern.dto;

public record PatternResponse(
		String metric,
		String condition,
		String comparison,
		int observations,
		int periodDays,
		double differencePercent,
		String interpretation) {

	public static String observedAssociation() {
		return "observed association";
	}
}
