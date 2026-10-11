package com.sikich.pps.analytics;

import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.analytics.baseline.BaselineService;
import com.sikich.pps.analytics.dto.WeeklyReportFullResponse;
import com.sikich.pps.analytics.dto.WeeklyRhythm;
import com.sikich.pps.analytics.pattern.PatternService;
import com.sikich.pps.analytics.pattern.dto.PatternResponse;
import com.sikich.pps.analytics.weeklyreport.TimeAllocationService;
import com.sikich.pps.analytics.weeklyreport.WeeklyReportService;
import com.sikich.pps.analytics.weeklyreport.dto.BestDay;
import com.sikich.pps.analytics.weeklyreport.dto.BestTime;
import com.sikich.pps.analytics.weeklyreport.dto.TimeAllocation;
import com.sikich.pps.analytics.weeklyreport.dto.WeeklyReportResponse;
import com.sikich.pps.identity.user.User;
import com.sikich.pps.identity.user.UserRepository;
import com.sikich.pps.planning.task.Task;
import com.sikich.pps.planning.task.TaskRepository;
import com.sikich.pps.planning.task.TaskStatus;
import com.sikich.pps.progress.DailyActivityService;
import com.sikich.pps.shared.error.UserNotFoundException;
import com.sikich.pps.tracking.worksession.CompletionStatus;
import com.sikich.pps.tracking.worksession.WorkSession;
import com.sikich.pps.tracking.worksession.WorkSessionRepository;

@Service
@Transactional(readOnly = true)
public class WeeklyReportAssemblyService {

	static final int STRONG_OBSERVATIONS = 20;
	static final int MAX_RECOMMENDATIONS = 3;
	static final int MAX_RESULTS = 10;

	private final WeeklyReportService weeklyReportService;
	private final TimeAllocationService allocationService;
	private final BaselineService baselineService;
	private final PatternService patternService;
	private final UserRepository userRepository;
	private final WorkSessionRepository workSessionRepository;
	private final TaskRepository taskRepository;
	private final DailyActivityService activityService;

	public WeeklyReportAssemblyService(WeeklyReportService weeklyReportService,
			TimeAllocationService allocationService, BaselineService baselineService,
			PatternService patternService, UserRepository userRepository,
			WorkSessionRepository workSessionRepository, TaskRepository taskRepository,
			DailyActivityService activityService) {
		this.weeklyReportService = weeklyReportService;
		this.allocationService = allocationService;
		this.baselineService = baselineService;
		this.patternService = patternService;
		this.userRepository = userRepository;
		this.workSessionRepository = workSessionRepository;
		this.taskRepository = taskRepository;
		this.activityService = activityService;
	}

	public WeeklyReportFullResponse weeklyReport(UUID userId, int weekOffset) {
		User user = userRepository.findById(userId)
				.orElseThrow(() -> new UserNotFoundException(userId));
		ZoneId zone = ZoneId.of(user.getTimezone());
		LocalDate weekStart = LocalDate.now(zone).with(DayOfWeek.MONDAY).plusWeeks(weekOffset);
		LocalDate weekEnd = weekStart.plusDays(6);

		WeeklyReportResponse report = weeklyReportService.report(userId, weekOffset);
		List<TimeAllocation> byArea = allocationService.allocation(userId, weekStart, weekEnd);
		BestDay bestDay = weeklyReportService.bestDay(userId, weekStart, weekEnd);
		BestTime bestTime = weeklyReportService.bestTime(userId, weekStart, weekEnd);
		List<String> realResults = realResults(userId, weekStart, weekEnd, zone);
		List<PatternResponse> patterns = patternService.detectPatterns(userId).stream()
				.filter(pattern -> pattern.observations() >= STRONG_OBSERVATIONS)
				.toList();

		return new WeeklyReportFullResponse(
				report.weekNumber(),
				report.year(),
				report.from(),
				report.to(),
				report.totals(),
				report.previousTotals(),
				report.workChangePercent(),
				byArea,
				bestDay,
				bestTime,
				weeklyRhythm(userId, weekStart, weekEnd, zone),
				realResults,
				patterns,
				baselineService.baseline(userId),
				recommendations(report, bestDay, bestTime));
	}

	private WeeklyRhythm weeklyRhythm(UUID userId, LocalDate from, LocalDate to, ZoneId zone) {
		int activeDays = (int) activityService.loadActivityBetween(userId, from, to).values().stream()
				.filter(activity -> activity.isActive())
				.count();
		Instant fromInstant = from.atStartOfDay(zone).toInstant();
		Instant toInstant = to.plusDays(1).atStartOfDay(zone).toInstant();
		List<Task> scheduled = taskRepository
				.findAllByUserIdAndScheduledStartBetweenOrderByScheduledStartAsc(userId, fromInstant, toInstant)
				.stream()
				.filter(task -> task.getStatus() != TaskStatus.CANCELLED
						&& task.getStatus() != TaskStatus.ARCHIVED)
				.toList();
		Instant now = Instant.now();
		int completed = (int) scheduled.stream()
				.filter(task -> task.getStatus() == TaskStatus.COMPLETED)
				.count();
		int missed = (int) scheduled.stream()
				.filter(task -> task.getStatus() == TaskStatus.SKIPPED
						|| (isOpen(task) && scheduledEnd(task).isBefore(now)))
				.count();
		return new WeeklyRhythm(activeDays, 7, scheduled.size(), completed, missed);
	}

	private boolean isOpen(Task task) {
		return task.getStatus() == TaskStatus.TODO || task.getStatus() == TaskStatus.IN_PROGRESS;
	}

	private Instant scheduledEnd(Task task) {
		if (task.getScheduledEnd() != null) {
			return task.getScheduledEnd();
		}
		int minutes = task.getEstimatedMinutes() == null ? 60 : task.getEstimatedMinutes();
		return task.getScheduledStart().plusSeconds(minutes * 60L);
	}

	private List<String> realResults(UUID userId, LocalDate from, LocalDate to, ZoneId zone) {
		Instant fromInstant = from.atStartOfDay(zone).toInstant();
		Instant toInstant = to.plusDays(1).atStartOfDay(zone).toInstant();

		Set<String> results = new LinkedHashSet<>();
		for (WorkSession session : workSessionRepository
				.findAllByUserIdAndStartedAtBetweenOrderByStartedAtAsc(userId, fromInstant, toInstant)) {
			if (session.getStatus() != CompletionStatus.COMPLETED
					|| session.getResultNote() == null
					|| session.getResultNote().isBlank()) {
				continue;
			}
			results.add(session.getResultNote().trim());
			if (results.size() >= MAX_RESULTS) {
				break;
			}
		}
		return new ArrayList<>(results);
	}

	private List<String> recommendations(WeeklyReportResponse report, BestDay bestDay, BestTime bestTime) {
		List<String> recommendations = new ArrayList<>();
		if (report.totals().sessions() == 0) {
			recommendations.add("No sessions logged — start with a 20-minute minimum day.");
			return recommendations;
		}
		if (report.workChangePercent() != null && report.workChangePercent() < -20) {
			recommendations.add("Down %d%% vs last week — a short minimum day can rebuild rhythm."
					.formatted(Math.round(-report.workChangePercent())));
		}
		if (bestDay != null) {
			recommendations.add("Schedule demanding work on %s: historically your best day."
					.formatted(dayName(bestDay.date())));
		}
		if (bestTime != null && recommendations.size() < MAX_RECOMMENDATIONS) {
			recommendations.add("Your strongest hours are %s–%s: protect them for deep work."
					.formatted(bestTime.startTime(), bestTime.endTime()));
		}
		return recommendations.size() > MAX_RECOMMENDATIONS
				? recommendations.subList(0, MAX_RECOMMENDATIONS)
				: recommendations;
	}

	private String dayName(LocalDate date) {
		String name = date.getDayOfWeek().name();
		return name.charAt(0) + name.substring(1).toLowerCase(java.util.Locale.ENGLISH);
	}
}
