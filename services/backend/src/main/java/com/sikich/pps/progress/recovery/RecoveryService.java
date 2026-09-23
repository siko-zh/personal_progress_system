package com.sikich.pps.progress.recovery;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.analytics.baseline.BaselineService;
import com.sikich.pps.analytics.baseline.dto.PersonalBaseline;
import com.sikich.pps.planning.task.TaskRepository;
import com.sikich.pps.planning.task.TaskStatus;
import com.sikich.pps.progress.DailyActivity;
import com.sikich.pps.progress.DailyActivityService;
import com.sikich.pps.progress.momentum.MomentumProperties;
import com.sikich.pps.progress.momentum.MomentumSnapshotService;
import com.sikich.pps.progress.recovery.dto.RecoveryStatusResponse;

@Service
@Transactional
public class RecoveryService {

	private final MomentumSnapshotService snapshotService;
	private final BaselineService baselineService;
	private final DailyActivityService activityService;
	private final TaskRepository taskRepository;
	private final RecoveryProperties properties;
	private final MomentumProperties momentumProperties;

	public RecoveryService(MomentumSnapshotService snapshotService, BaselineService baselineService,
			DailyActivityService activityService, TaskRepository taskRepository,
			RecoveryProperties properties, MomentumProperties momentumProperties) {
		this.snapshotService = snapshotService;
		this.baselineService = baselineService;
		this.activityService = activityService;
		this.taskRepository = taskRepository;
		this.properties = properties;
		this.momentumProperties = momentumProperties;
	}

	public RecoveryStatusResponse status(UUID userId) {
		ZoneId zone = activityService.userZone(userId);
		LocalDate today = LocalDate.now(zone);

		if (minimumDayMaintained(userId, today)) {
			return new RecoveryStatusResponse(false, List.of());
		}

		List<String> reasons = new ArrayList<>();
		if (lowMomentum(userId, today)) {
			reasons.add("LOW_MOMENTUM");
		}
		if (belowBaseline(userId, today)) {
			reasons.add("BELOW_BASELINE");
		}
		if (skippedTasks(userId, today)) {
			reasons.add("SKIPPED_TASKS");
		}
		return new RecoveryStatusResponse(!reasons.isEmpty(), List.copyOf(reasons));
	}

	private boolean minimumDayMaintained(UUID userId, LocalDate today) {
		DailyActivity daily = activityService.loadActivityBetween(userId, today, today)
				.getOrDefault(today, new DailyActivity());
		return daily.workMinutes >= momentumProperties.getMinimumDayMinutes()
				|| daily.completedHabits > 0;
	}

	private boolean lowMomentum(UUID userId, LocalDate today) {
		if (!hasEnoughHistory(userId, today)) {
			return false;
		}
		for (int offset = 0; offset < properties.getWindowDays(); offset++) {
			int score = snapshotService.computeSnapshot(userId, today.minusDays(offset)).getScore();
			if (score >= properties.getMomentumThreshold()) {
				return false;
			}
		}
		return true;
	}

	private boolean hasEnoughHistory(UUID userId, LocalDate today) {
		Map<LocalDate, DailyActivity> activity =
				activityService.loadActivityBetween(userId, today.minusDays(29), today);
		long activeDays = activity.values().stream().filter(DailyActivity::isActive).count();
		return activeDays >= properties.getMinActiveDays();
	}

	private boolean belowBaseline(UUID userId, LocalDate today) {
		PersonalBaseline baseline = baselineService.baseline(userId);
		if (baseline.activeDays() == 0) {
			return false;
		}
		Map<LocalDate, DailyActivity> activity =
				activityService.loadActivityBetween(userId, today.minusDays(6), today);
		int recentMinutes = 0;
		int recentActive = 0;
		for (DailyActivity daily : activity.values()) {
			if (daily.isActive()) {
				recentActive++;
				recentMinutes += daily.workMinutes;
			}
		}
		if (recentActive == 0) {
			return true;
		}
		double recentAvg = (double) recentMinutes / recentActive;
		return recentAvg < baseline.avgDailyMinutes() * properties.getBaselineRatio();
	}

	private boolean skippedTasks(UUID userId, LocalDate today) {
		ZoneId zone = activityService.userZone(userId);
		Instant since = today.minusDays(6).atStartOfDay(zone).toInstant();
		long skipped = taskRepository.findAllByUserIdAndStatusOrderByCreatedAtDesc(userId, TaskStatus.SKIPPED)
				.stream()
				.filter(task -> task.getUpdatedAt() != null && !task.getUpdatedAt().isBefore(since))
				.count();
		return skipped >= properties.getSkippedTasksThreshold();
	}
}
