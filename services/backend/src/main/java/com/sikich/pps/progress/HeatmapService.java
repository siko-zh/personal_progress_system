package com.sikich.pps.progress;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.progress.dto.HeatmapDay;
import com.sikich.pps.progress.dto.HeatmapResponse;
import com.sikich.pps.progress.momentum.MomentumSnapshot;
import com.sikich.pps.progress.momentum.MomentumSnapshotRepository;
import com.sikich.pps.progress.momentum.MomentumSnapshotService;

@Service
@Transactional
public class HeatmapService {

	static final int DEFAULT_DAYS = 180;
	static final int MAX_DAYS = 366;

	private final MomentumSnapshotRepository snapshotRepository;
	private final MomentumSnapshotService snapshotService;
	private final DailyActivityService activityService;

	public HeatmapService(MomentumSnapshotRepository snapshotRepository,
			MomentumSnapshotService snapshotService, DailyActivityService activityService) {
		this.snapshotRepository = snapshotRepository;
		this.snapshotService = snapshotService;
		this.activityService = activityService;
	}

	public HeatmapResponse heatmap(UUID userId, LocalDate from, LocalDate to, HeatmapMetric metric) {
		ZoneId zone = activityService.userZone(userId);
		LocalDate today = LocalDate.now(zone);
		LocalDate effectiveTo = to != null ? to : today;
		if (effectiveTo.isAfter(today)) {
			effectiveTo = today;
		}
		LocalDate effectiveFrom = from != null ? from : effectiveTo.minusDays(DEFAULT_DAYS - 1);
		if (effectiveFrom.isAfter(effectiveTo)) {
			throw new InvalidProgressException("Range start cannot be after range end");
		}
		if (effectiveFrom.isBefore(effectiveTo.minusDays(MAX_DAYS - 1))) {
			throw new InvalidProgressException("Heatmap range cannot exceed " + MAX_DAYS + " days");
		}
		HeatmapMetric effectiveMetric = metric != null ? metric : HeatmapMetric.MOMENTUM;

		Map<LocalDate, MomentumSnapshot> snapshots = new HashMap<>();
		snapshotRepository.findAllByUserIdAndLocalDateBetweenOrderByLocalDateAsc(
				userId, effectiveFrom, effectiveTo).forEach(snapshot -> snapshots.put(snapshot.getLocalDate(), snapshot));
		if (!effectiveTo.isBefore(today)) {
			MomentumSnapshot current = snapshotService.computeSnapshot(userId, today);
			snapshots.put(today, current);
		}

		Map<LocalDate, DailyActivity> activity =
				activityService.loadActivityBetween(userId, effectiveFrom, effectiveTo);

		List<HeatmapDay> days = new ArrayList<>();
		for (LocalDate date = effectiveFrom; !date.isAfter(effectiveTo); date = date.plusDays(1)) {
			MomentumSnapshot snapshot = snapshots.get(date);
			DailyActivity daily = activity.getOrDefault(date, new DailyActivity());
			int score = snapshot != null ? snapshot.getScore() : 0;
			int workMinutes = snapshot != null ? snapshot.getWorkMinutes() : daily.workMinutes;
			days.add(new HeatmapDay(
					date,
					effectiveMetric == HeatmapMetric.MOMENTUM ? score : workMinutes,
					snapshot != null ? snapshot.getScore() : null,
					workMinutes,
					snapshot != null ? snapshot.getCompletedTasks() : daily.completedTasks,
					snapshot != null ? snapshot.getCompletedHabits() : daily.completedHabits,
					snapshot != null ? snapshot.isMinimumDayMaintained() : null));
		}

		return new HeatmapResponse(effectiveMetric, effectiveFrom, effectiveTo, days);
	}
}
