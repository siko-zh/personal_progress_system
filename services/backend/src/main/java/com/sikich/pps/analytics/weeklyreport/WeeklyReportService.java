package com.sikich.pps.analytics.weeklyreport;

import java.time.DayOfWeek;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.time.temporal.WeekFields;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.analytics.weeklyreport.dto.BestDay;
import com.sikich.pps.analytics.weeklyreport.dto.BestTime;
import com.sikich.pps.analytics.weeklyreport.dto.WeeklyReportResponse;
import com.sikich.pps.analytics.weeklyreport.dto.WeeklyTotals;
import com.sikich.pps.identity.user.User;
import com.sikich.pps.identity.user.UserRepository;
import com.sikich.pps.planning.task.Task;
import com.sikich.pps.planning.task.TaskRepository;
import com.sikich.pps.progress.DailyActivity;
import com.sikich.pps.progress.DailyActivityService;
import com.sikich.pps.shared.error.UserNotFoundException;
import com.sikich.pps.tracking.habit.HabitEntry;
import com.sikich.pps.tracking.habit.HabitEntryRepository;
import com.sikich.pps.tracking.habit.HabitEntryStatus;
import com.sikich.pps.tracking.worksession.CompletionStatus;
import com.sikich.pps.tracking.worksession.WorkSession;
import com.sikich.pps.tracking.worksession.WorkSessionRepository;

@Service
@Transactional(readOnly = true)
public class WeeklyReportService {

	private final UserRepository userRepository;
	private final WorkSessionRepository workSessionRepository;
	private final TaskRepository taskRepository;
	private final HabitEntryRepository habitEntryRepository;
	private final DailyActivityService activityService;

	public WeeklyReportService(UserRepository userRepository, WorkSessionRepository workSessionRepository,
			TaskRepository taskRepository, HabitEntryRepository habitEntryRepository,
			DailyActivityService activityService) {
		this.userRepository = userRepository;
		this.workSessionRepository = workSessionRepository;
		this.taskRepository = taskRepository;
		this.habitEntryRepository = habitEntryRepository;
		this.activityService = activityService;
	}

	public WeeklyReportResponse report(UUID userId, int weekOffset) {
		ZoneId zone = userZone(userId);
		LocalDate weekStart = LocalDate.now(zone)
				.with(DayOfWeek.MONDAY)
				.plusWeeks(weekOffset);
		LocalDate weekEnd = weekStart.plusDays(6);

		WeeklyTotals totals = totals(userId, weekStart, weekEnd, zone);
		WeeklyTotals previous = totals(userId, weekStart.minusWeeks(1), weekEnd.minusWeeks(1), zone);

		Double changePercent = null;
		if (previous.workMinutes() > 0) {
			changePercent = (totals.workMinutes() - previous.workMinutes()) * 100.0 / previous.workMinutes();
		}

		WeekFields weekFields = WeekFields.ISO;
		return new WeeklyReportResponse(
				weekStart.get(weekFields.weekOfWeekBasedYear()),
				weekStart.get(weekFields.weekBasedYear()),
				weekStart,
				weekEnd,
				totals,
				previous,
				changePercent);
	}

	public BestDay bestDay(UUID userId, LocalDate from, LocalDate to) {
		Map<LocalDate, DailyActivity> activity =
				activityService.loadActivityBetween(userId, from, to);

		LocalDate bestDate = null;
		int bestMinutes = 0;
		List<LocalDate> days = new ArrayList<>(activity.keySet());
		days.sort(LocalDate::compareTo);
		for (LocalDate day : days) {
			int minutes = activity.get(day).workMinutes;
			if (minutes > bestMinutes) {
				bestMinutes = minutes;
				bestDate = day;
			}
		}
		if (bestDate == null) {
			return null;
		}
		return new BestDay(bestDate, bestMinutes);
	}

	public BestTime bestTime(UUID userId, LocalDate from, LocalDate to) {
		ZoneId zone = activityService.userZone(userId);
		Instant rangeStart = from.atStartOfDay(zone).toInstant();
		Instant rangeEnd = to.plusDays(1).atStartOfDay(zone).toInstant();

		int[] minutesByHour = new int[24];
		int total = 0;
		for (WorkSession session : workSessionRepository
				.findAllByUserIdAndStartedAtBetweenOrderByStartedAtAsc(userId, rangeStart, rangeEnd)) {
			if (session.getStatus() != CompletionStatus.COMPLETED || session.getDurationMinutes() == null) {
				continue;
			}
			Instant sessionEnd = session.getEndedAt() != null
					? session.getEndedAt()
					: session.getStartedAt().plus(session.getDurationMinutes(), ChronoUnit.MINUTES);
			Instant cursor = session.getStartedAt().isBefore(rangeStart) ? rangeStart : session.getStartedAt();
			Instant end = sessionEnd.isAfter(rangeEnd) ? rangeEnd : sessionEnd;
			while (cursor.isBefore(end)) {
				Instant hourEnd = cursor.truncatedTo(ChronoUnit.HOURS).plus(1, ChronoUnit.HOURS);
				Instant sliceEnd = hourEnd.isBefore(end) ? hourEnd : end;
				int minutes = (int) Duration.between(cursor, sliceEnd).toMinutes();
				minutesByHour[cursor.atZone(zone).getHour()] += minutes;
				total += minutes;
				cursor = sliceEnd;
			}
		}
		if (total == 0) {
			return null;
		}

		int bestHour = 0;
		int bestMinutes = -1;
		for (int hour = 0; hour + 3 <= 24; hour++) {
			int windowMinutes = minutesByHour[hour] + minutesByHour[hour + 1] + minutesByHour[hour + 2];
			if (windowMinutes > bestMinutes) {
				bestMinutes = windowMinutes;
				bestHour = hour;
			}
		}
		return new BestTime(LocalTime.of(bestHour, 0), LocalTime.of(bestHour + 3, 0), bestMinutes);
	}

	private WeeklyTotals totals(UUID userId, LocalDate from, LocalDate to, ZoneId zone) {
		Instant fromInstant = from.atStartOfDay(zone).toInstant();
		Instant toInstant = to.plusDays(1).atStartOfDay(zone).toInstant();

		List<WorkSession> sessions = workSessionRepository
				.findAllByUserIdAndStartedAtBetweenOrderByStartedAtAsc(userId, fromInstant, toInstant)
				.stream()
				.filter(session -> session.getStatus() == CompletionStatus.COMPLETED
						&& session.getDurationMinutes() != null)
				.toList();
		List<Task> tasks = taskRepository
				.findAllByUserIdAndCompletedAtBetween(userId, fromInstant, toInstant)
				.stream()
				.filter(task -> task.getCompletedAt() != null)
				.toList();
		List<HabitEntry> entries = habitEntryRepository
				.findAllByUserIdAndLocalDateBetweenOrderByLocalDateAsc(userId, from, to)
				.stream()
				.filter(entry -> entry.getStatus() == HabitEntryStatus.DONE
						|| entry.getStatus() == HabitEntryStatus.MINIMUM)
				.toList();

		return new WeeklyTotals(
				sessions.stream().mapToInt(WorkSession::getDurationMinutes).sum(),
				sessions.size(),
				tasks.size(),
				entries.size());
	}

	private ZoneId userZone(UUID userId) {
		User user = userRepository.findById(userId)
				.orElseThrow(() -> new UserNotFoundException(userId));
		return ZoneId.of(user.getTimezone());
	}
}
