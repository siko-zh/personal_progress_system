package com.sikich.pps.progress;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.identity.user.User;
import com.sikich.pps.identity.user.UserRepository;
import com.sikich.pps.planning.area.Area;
import com.sikich.pps.planning.area.AreaRepository;
import com.sikich.pps.planning.goal.Goal;
import com.sikich.pps.planning.goal.GoalRepository;
import com.sikich.pps.planning.task.Task;
import com.sikich.pps.planning.task.TaskRepository;
import com.sikich.pps.progress.dto.AreaHistory;
import com.sikich.pps.progress.dto.HistoryResponse;
import com.sikich.pps.progress.dto.ProgressBaseline;
import com.sikich.pps.shared.error.UserNotFoundException;
import com.sikich.pps.tracking.habit.HabitEntry;
import com.sikich.pps.tracking.habit.HabitEntryRepository;
import com.sikich.pps.tracking.habit.HabitEntryStatus;
import com.sikich.pps.tracking.worksession.CompletionStatus;
import com.sikich.pps.tracking.worksession.WorkSession;
import com.sikich.pps.tracking.worksession.WorkSessionRepository;

@Service
@Transactional(readOnly = true)
public class HistoryService {

	private final WorkSessionRepository workSessionRepository;
	private final TaskRepository taskRepository;
	private final HabitEntryRepository habitEntryRepository;
	private final AreaRepository areaRepository;
	private final GoalRepository goalRepository;
	private final UserRepository userRepository;

	public HistoryService(WorkSessionRepository workSessionRepository, TaskRepository taskRepository,
			HabitEntryRepository habitEntryRepository, AreaRepository areaRepository,
			GoalRepository goalRepository, UserRepository userRepository) {
		this.workSessionRepository = workSessionRepository;
		this.taskRepository = taskRepository;
		this.habitEntryRepository = habitEntryRepository;
		this.areaRepository = areaRepository;
		this.goalRepository = goalRepository;
		this.userRepository = userRepository;
	}

	public HistoryResponse history(UUID userId, HistoryRange range) {
		User user = userRepository.findById(userId)
				.orElseThrow(() -> new UserNotFoundException(userId));
		ZoneId zone = ZoneId.of(user.getTimezone());
		LocalDate to = LocalDate.now(zone);
		HistoryRange effectiveRange = range != null ? range : HistoryRange.THREE_MONTHS;
		LocalDate from = switch (effectiveRange) {
			case THREE_MONTHS -> to.minusMonths(3);
			case SIX_MONTHS -> to.minusMonths(6);
			case TWELVE_MONTHS -> to.minusMonths(12);
			case ALL -> user.getCreatedAt().atZone(zone).toLocalDate();
		};

		Instant fromInstant = from.atStartOfDay(zone).toInstant();
		Instant toInstant = to.plusDays(1).atStartOfDay(zone).toInstant();

		List<WorkSession> sessions = workSessionRepository
				.findAllByUserIdAndStartedAtBetweenOrderByStartedAtAsc(userId, fromInstant, toInstant)
				.stream()
				.filter(session -> session.getStatus() == CompletionStatus.COMPLETED
						&& session.getDurationMinutes() != null)
				.toList();
		List<Task> completedTasks = taskRepository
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

		Map<UUID, Area> areasById = new HashMap<>();
		areaRepository.findAllByUserId(userId).forEach(area -> areasById.put(area.getId(), area));
		Map<UUID, String> goalTitles = new HashMap<>();
		goalRepository.findAllByUserIdOrderByCreatedAtDesc(userId)
				.forEach(goal -> goalTitles.put(goal.getId(), goal.getTitle()));
		Map<UUID, UUID> taskAreas = new HashMap<>();
		taskRepository.findAllByUserIdOrderByCreatedAtDesc(userId)
				.forEach(task -> taskAreas.put(task.getId(), task.getAreaId()));

		Map<UUID, Bucket> buckets = new HashMap<>();
		for (WorkSession session : sessions) {
			Bucket bucket = bucketFor(buckets, taskAreas.get(session.getTaskId()));
			bucket.workMinutes += session.getDurationMinutes();
			bucket.sessions++;
		}
		for (Task task : completedTasks) {
			Bucket bucket = bucketFor(buckets, task.getAreaId());
			bucket.tasksCompleted++;
		}

		List<AreaHistory> byArea = new ArrayList<>();
		for (Map.Entry<UUID, Bucket> entry : buckets.entrySet()) {
			Area area = entry.getKey() == null ? null : areasById.get(entry.getKey());
			Bucket bucket = entry.getValue();
			UUID goalId = area == null ? null : area.getGoalId();
			byArea.add(new AreaHistory(
					entry.getKey(),
					area == null ? null : area.getTitle(),
					goalId,
					goalId == null ? null : goalTitles.get(goalId),
					bucket.workMinutes,
					bucket.sessions,
					bucket.tasksCompleted));
		}
		byArea.sort(Comparator.comparingInt(AreaHistory::workMinutes).reversed());

		int workMinutes = sessions.stream().mapToInt(WorkSession::getDurationMinutes).sum();
		int resultsRecorded = (int) sessions.stream()
				.filter(session -> session.getResultNote() != null && !session.getResultNote().isBlank())
				.count();

		return new HistoryResponse(
				effectiveRange,
				from,
				to,
				workMinutes,
				sessions.size(),
				completedTasks.size(),
				entries.size(),
				resultsRecorded,
				byArea,
				baseline(sessions, from, to, zone));
	}

	private ProgressBaseline baseline(List<WorkSession> sessions, LocalDate from, LocalDate to, ZoneId zone) {
		long totalDays = ChronoUnit.DAYS.between(from, to.plusDays(1));
		long halfDays = Math.max(1, totalDays / 2);
		LocalDate pivot = from.plusDays(halfDays);

		Map<LocalDate, Integer> minutesByDay = new HashMap<>();
		for (WorkSession session : sessions) {
			LocalDate day = session.getStartedAt().atZone(zone).toLocalDate();
			minutesByDay.merge(day, session.getDurationMinutes(), Integer::sum);
		}

		double thenSum = 0;
		int thenActive = 0;
		double nowSum = 0;
		int nowActive = 0;
		for (Map.Entry<LocalDate, Integer> day : minutesByDay.entrySet()) {
			if (day.getKey().isBefore(pivot)) {
				thenSum += day.getValue();
				thenActive++;
			}
			else {
				nowSum += day.getValue();
				nowActive++;
			}
		}

		return new ProgressBaseline(
				thenActive == 0 ? 0.0 : thenSum / thenActive,
				nowActive == 0 ? 0.0 : nowSum / nowActive);
	}

	private static class Bucket {

		int workMinutes;
		int sessions;
		int tasksCompleted;
	}

	private Bucket bucketFor(Map<UUID, Bucket> buckets, UUID areaId) {
		return buckets.computeIfAbsent(areaId, key -> new Bucket());
	}
}
