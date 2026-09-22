package com.sikich.pps.progress.momentum;

import org.springframework.stereotype.Component;

@Component
public class MomentumCalculator {

	private final MomentumProperties properties;

	public MomentumCalculator(MomentumProperties properties) {
		this.properties = properties;
	}

	public DailyMomentum calculate(DailyMomentumInput input) {
		int workMinutes = Math.max(0, input.workMinutes());
		int activeDays = Math.min(7, Math.max(0, input.activeDaysLast7()));
		int inactiveStreak = Math.max(0, input.inactiveStreakBefore());

		double workScore = properties.getWorkWeight()
				* Math.min(1.0, (double) workMinutes / properties.getWorkCapMinutes());

		double goalScore = 0.0;
		if (input.activeGoals() > 0) {
			goalScore = properties.getGoalWeight()
					* Math.min(1.0, (double) Math.max(0, input.goalsTouched()) / input.activeGoals());
		}

		double consistencyScore = properties.getConsistencyWeight() * ((double) activeDays / 7);

		boolean activeToday = workMinutes > 0 || input.habitDone() || input.goalsTouched() > 0;
		double recoveryScore = 0.0;
		if (activeToday) {
			recoveryScore = Math.max(0.0,
					properties.getRecoveryWeight() - properties.getRecoveryPenaltyPerDay() * inactiveStreak);
		}

		boolean minimumDay = workMinutes >= properties.getMinimumDayMinutes() || input.habitDone();

		int score = (int) Math.round(workScore + goalScore + consistencyScore + recoveryScore);

		return new DailyMomentum(
				Math.min(100, Math.max(0, score)),
				workScore,
				goalScore,
				consistencyScore,
				recoveryScore,
				minimumDay,
				properties.getAlgorithmVersion());
	}
}
