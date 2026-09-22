package com.sikich.pps.progress.streak;

import java.time.LocalDate;
import java.util.Map;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.progress.DailyActivity;
import com.sikich.pps.progress.DailyActivityService;

@Service
@Transactional(readOnly = true)
public class StreakService {

	static final int MAX_LOOKBACK_DAYS = 366;

	private final DailyActivityService activityService;

	public StreakService(DailyActivityService activityService) {
		this.activityService = activityService;
	}

	public int currentStreak(UUID userId, LocalDate date) {
		LocalDate windowStart = date.minusDays(MAX_LOOKBACK_DAYS);
		Map<LocalDate, DailyActivity> activity =
				activityService.loadActivityBetween(userId, windowStart, date);

		int streak = 0;
		LocalDate day = date;
		while (!day.isBefore(windowStart)) {
			DailyActivity daily = activity.get(day);
			if (daily == null || !daily.isActive()) {
				break;
			}
			streak++;
			day = day.minusDays(1);
		}
		return streak;
	}
}
