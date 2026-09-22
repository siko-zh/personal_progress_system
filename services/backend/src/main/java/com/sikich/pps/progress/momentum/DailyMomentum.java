package com.sikich.pps.progress.momentum;

public record DailyMomentum(
		int score,
		double workScore,
		double goalScore,
		double consistencyScore,
		double recoveryScore,
		boolean minimumDayMaintained,
		String algorithmVersion) {
}
