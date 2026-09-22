package com.sikich.pps.progress;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.planning.goal.GoalRepository;
import com.sikich.pps.planning.goal.GoalStatus;
import com.sikich.pps.progress.dto.MomentumBreakdown;
import com.sikich.pps.progress.dto.MomentumDetailResponse;
import com.sikich.pps.progress.momentum.DailyMomentum;
import com.sikich.pps.progress.momentum.DailyMomentumInput;
import com.sikich.pps.progress.momentum.MomentumCalculator;
import com.sikich.pps.progress.momentum.MomentumProperties;
import com.sikich.pps.progress.momentum.MomentumSnapshot;
import com.sikich.pps.progress.momentum.MomentumSnapshotService;
import com.sikich.pps.progress.momentum.TrendCalculator;
import com.sikich.pps.progress.streak.StreakService;

@Service
@Transactional
public class MomentumDetailService {

	private final MomentumSnapshotService snapshotService;
	private final StreakService streakService;
	private final MomentumCalculator calculator;
	private final MomentumProperties properties;
	private final DailyActivityService activityService;
	private final GoalRepository goalRepository;

	public MomentumDetailService(MomentumSnapshotService snapshotService, StreakService streakService,
			MomentumCalculator calculator, MomentumProperties properties,
			DailyActivityService activityService, GoalRepository goalRepository) {
		this.snapshotService = snapshotService;
		this.streakService = streakService;
		this.calculator = calculator;
		this.properties = properties;
		this.activityService = activityService;
		this.goalRepository = goalRepository;
	}

	public MomentumDetailResponse currentMomentum(UUID userId) {
		ZoneId zone = activityService.userZone(userId);
		LocalDate today = LocalDate.now(zone);

		Map<LocalDate, DailyActivity> activity =
				activityService.loadActivityBetween(userId, today.minusDays(29), today);
		DailyActivity current = activity.getOrDefault(today, new DailyActivity());
		int activeGoals = (int) goalRepository.findAllByUserIdOrderByCreatedAtDesc(userId).stream()
				.filter(goal -> goal.getStatus() == GoalStatus.ACTIVE)
				.count();

		int activeDays7 = 0;
		for (int offset = 0; offset < 7; offset++) {
			DailyActivity daily = activity.get(today.minusDays(offset));
			if (daily != null && daily.isActive()) {
				activeDays7++;
			}
		}
		int inactiveStreak = 0;
		for (int offset = 1; offset < 30; offset++) {
			DailyActivity daily = activity.get(today.minusDays(offset));
			if (daily != null && daily.isActive()) {
				break;
			}
			inactiveStreak++;
		}

		DailyMomentum momentum = calculator.calculate(new DailyMomentumInput(
				current.workMinutes,
				current.goals.size(),
				activeGoals,
				activeDays7,
				inactiveStreak,
				current.completedHabits > 0));

		MomentumSnapshot weekAgo = snapshotService.computeSnapshot(userId, today.minusDays(7));
		int streak = streakService.currentStreak(userId, today);

		return new MomentumDetailResponse(
				today,
				momentum.score(),
				momentum.score() - weekAgo.getScore(),
				streak,
				TrendCalculator.average(scoresBeforeToday(userId, today, 6, momentum.score()), 7),
				TrendCalculator.average(scoresBeforeToday(userId, today, 13, momentum.score()), 14),
				TrendCalculator.average(scoresBeforeToday(userId, today, 29, momentum.score()), 30),
				new MomentumBreakdown(
						momentum.workScore(),
						momentum.goalScore(),
						momentum.consistencyScore(),
						momentum.recoveryScore()),
				momentum.minimumDayMaintained(),
				properties.getAlgorithmVersion());
	}

	private List<Integer> scoresBeforeToday(UUID userId, LocalDate today, int days,
			int currentScore) {
		List<Integer> scores = new ArrayList<>(
				snapshotService.previousScores(userId, today.minusDays(days), today));
		scores.add(currentScore);
		return scores;
	}
}
