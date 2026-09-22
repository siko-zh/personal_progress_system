package com.sikich.pps.progress.momentum;

public record DailyMomentumInput(
		int workMinutes,
		int goalsTouched,
		int activeGoals,
		int activeDaysLast7,
		int inactiveStreakBefore,
		boolean habitDone) {
}
