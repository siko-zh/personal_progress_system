package com.sikich.pps.analytics.weeklyreport;

import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.WeekFields;
import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.analytics.weeklyreport.dto.WeeklyReportResponse;
import com.sikich.pps.analytics.weeklyreport.dto.WeeklyTotals;
import com.sikich.pps.identity.user.User;
import com.sikich.pps.identity.user.UserRepository;
import com.sikich.pps.planning.task.Task;
import com.sikich.pps.planning.task.TaskRepository;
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

	public WeeklyReportService(UserRepository userRepository, WorkSessionRepository workSessionRepository,
			TaskRepository taskRepository, HabitEntryRepository habitEntryRepository) {
		this.userRepository = userRepository;
		this.workSessionRepository = workSessionRepository;
		this.taskRepository = taskRepository;
		this.habitEntryRepository = habitEntryRepository;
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
