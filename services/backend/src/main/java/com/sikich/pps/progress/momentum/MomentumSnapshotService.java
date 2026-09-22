package com.sikich.pps.progress.momentum;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.planning.goal.GoalRepository;
import com.sikich.pps.planning.goal.GoalStatus;
import com.sikich.pps.progress.DailyActivity;
import com.sikich.pps.progress.DailyActivityService;

@Service
@Transactional
public class MomentumSnapshotService {

	static final int HISTORY_DAYS = 30;

	private final MomentumSnapshotRepository snapshotRepository;
	private final MomentumCalculator calculator;
	private final MomentumProperties properties;
	private final DailyActivityService activityService;
	private final GoalRepository goalRepository;

	public MomentumSnapshotService(MomentumSnapshotRepository snapshotRepository,
			MomentumCalculator calculator, MomentumProperties properties,
			DailyActivityService activityService, GoalRepository goalRepository) {
		this.snapshotRepository = snapshotRepository;
		this.calculator = calculator;
		this.properties = properties;
		this.activityService = activityService;
		this.goalRepository = goalRepository;
	}

	public MomentumSnapshot computeSnapshot(UUID userId, LocalDate date) {
		return snapshotRepository.findByUserIdAndLocalDate(userId, date)
				.orElseGet(() -> calculateAndSave(userId, date));
	}

	@Transactional(readOnly = true)
	public List<Integer> previousScores(UUID userId, LocalDate fromInclusive, LocalDate toExclusive) {
		return snapshotRepository
				.findAllByUserIdAndLocalDateBetweenOrderByLocalDateAsc(
						userId, fromInclusive, toExclusive.minusDays(1))
				.stream()
				.map(MomentumSnapshot::getScore)
				.toList();
	}

	private MomentumSnapshot calculateAndSave(UUID userId, LocalDate date) {
		LocalDate windowStart = date.minusDays(HISTORY_DAYS - 1);
		Map<LocalDate, DailyActivity> activityByDate =
				activityService.loadActivityBetween(userId, windowStart, date);

		DailyActivity today = activityByDate.getOrDefault(date, new DailyActivity());
		int activeGoals = (int) goalRepository.findAllByUserIdOrderByCreatedAtDesc(userId).stream()
				.filter(goal -> goal.getStatus() == GoalStatus.ACTIVE)
				.count();

		int activeDays7 = 0;
		for (int offset = 0; offset < 7; offset++) {
			if (isActive(activityByDate.get(date.minusDays(offset)))) {
				activeDays7++;
			}
		}
		int inactiveStreak = 0;
		for (int offset = 1; offset < HISTORY_DAYS; offset++) {
			if (isActive(activityByDate.get(date.minusDays(offset)))) {
				break;
			}
			inactiveStreak++;
		}

		DailyMomentum momentum = calculator.calculate(new DailyMomentumInput(
				today.workMinutes,
				today.goals.size(),
				activeGoals,
				activeDays7,
				inactiveStreak,
				today.completedHabits > 0));

		List<Integer> previousScores = snapshotRepository
				.findAllByUserIdAndLocalDateBetweenOrderByLocalDateAsc(userId, windowStart, date.minusDays(1))
				.stream()
				.map(MomentumSnapshot::getScore)
				.toList();

		MomentumSnapshot snapshot = new MomentumSnapshot(
				UUID.randomUUID(),
				userId,
				date,
				momentum.score(),
				today.workMinutes,
				today.completedTasks,
				today.completedHabits,
				today.goals.size(),
				activeGoals,
				momentum.minimumDayMaintained(),
				TrendCalculator.average(appended(previousScores, momentum.score()), 7),
				TrendCalculator.average(appended(previousScores, momentum.score()), 14),
				TrendCalculator.average(appended(previousScores, momentum.score()), 30),
				properties.getAlgorithmVersion());

		return snapshotRepository.save(snapshot);
	}

	private boolean isActive(DailyActivity activity) {
		return activity != null && activity.isActive();
	}

	private List<Integer> appended(List<Integer> previousScores, int currentScore) {
		List<Integer> all = new ArrayList<>(previousScores);
		all.add(currentScore);
		return all;
	}
}
