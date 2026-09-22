package com.sikich.pps.progress.momentum;

import java.util.List;

public final class TrendCalculator {

	private TrendCalculator() {
	}

	public static double average(List<Integer> scores, int window) {
		if (scores == null || scores.isEmpty() || window <= 0) {
			return 0.0;
		}
		List<Integer> relevant = scores.size() >= window
				? scores.subList(scores.size() - window, scores.size())
				: scores;
		return relevant.stream().mapToInt(Integer::intValue).average().orElse(0.0);
	}
}
