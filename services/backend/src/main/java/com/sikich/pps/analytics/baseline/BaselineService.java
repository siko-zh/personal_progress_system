package com.sikich.pps.analytics.baseline;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Map;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.analytics.baseline.dto.PersonalBaseline;
import com.sikich.pps.progress.DailyActivity;
import com.sikich.pps.progress.DailyActivityService;

@Service
@Transactional(readOnly = true)
public class BaselineService {

	static final int PERIOD_DAYS = 28;

	private final DailyActivityService activityService;

	public BaselineService(DailyActivityService activityService) {
		this.activityService = activityService;
	}

	public PersonalBaseline baseline(UUID userId) {
		ZoneId zone = activityService.userZone(userId);
		LocalDate today = LocalDate.now(zone);
		LocalDate from = today.minusDays(PERIOD_DAYS - 1);

		Map<LocalDate, DailyActivity> activity = activityService.loadActivityBetween(userId, from, today);

		int totalMinutes = 0;
		int activeDays = 0;
		for (DailyActivity daily : activity.values()) {
			if (!daily.isActive()) {
				continue;
			}
			activeDays++;
			totalMinutes += daily.workMinutes;
		}

		return new PersonalBaseline(
				PERIOD_DAYS,
				activeDays,
				activeDays == 0 ? 0.0 : (double) totalMinutes / activeDays,
				totalMinutes);
	}
}
