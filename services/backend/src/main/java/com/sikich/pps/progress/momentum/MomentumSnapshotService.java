package com.sikich.pps.progress.momentum;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.identity.user.User;
import com.sikich.pps.identity.user.UserRepository;
import com.sikich.pps.planning.area.Area;
import com.sikich.pps.planning.area.AreaRepository;
import com.sikich.pps.planning.goal.Goal;
import com.sikich.pps.planning.goal.GoalRepository;
import com.sikich.pps.planning.goal.GoalStatus;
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
@Transactional
public class MomentumSnapshotService {

	static final int HISTORY_DAYS = 30;

	private final MomentumSnapshotRepository snapshotRepository;
	private final MomentumCalculator calculator;
	private final MomentumProperties properties;
	private final UserRepository userRepository;
	private final WorkSessionRepository workSessionRepository;
	private final TaskRepository taskRepository;
	private final HabitEntryRepository habitEntryRepository;
	private final AreaRepository areaRepository;
	private final GoalRepository goalRepository;

	public MomentumSnapshotService(MomentumSnapshotRepository snapshotRepository,
			MomentumCalculator calculator, MomentumProperties properties, UserRepository userRepository,
			WorkSessionRepository workSessionRepository, TaskRepository taskRepository,
			HabitEntryRepository habitEntryRepository, AreaRepository areaRepository,
			GoalRepository goalRepository) {
		this.snapshotRepository = snapshotRepository;
		this.calculator = calculator;
		this.properties = properties;
		this.userRepository = userRepository;
		this.workSessionRepository = workSessionRepository;
		this.taskRepository = taskRepository;
		this.habitEntryRepository = habitEntryRepository;
		this.areaRepository = areaRepository;
		this.goalRepository = goalRepository;
	}

	public MomentumSnapshot computeSnapshot(UUID userId, LocalDate date) {
		return snapshotRepository.findByUserIdAndLocalDate(userId, date)
				.orElseGet(() -> calculateAndSave(userId, date));
	}

	private MomentumSnapshot calculateAndSave(UUID userId, LocalDate date) {
		ZoneId zone = userZone(userId);
		LocalDate windowStart = date.minusDays(HISTORY_DAYS - 1);
		Instant rangeStart = windowStart.atStartOfDay(zone).toInstant();
		Instant rangeEnd = date.plusDays(1).atStartOfDay(zone).toInstant();

		List<WorkSession> sessions = workSessionRepository
				.findAllByUserIdAndStartedAtBetweenOrderByStartedAtAsc(userId, rangeStart, rangeEnd);
		List<Task> completedTasks = taskRepository
				.findAllByUserIdAndCompletedAtBetween(userId, rangeStart, rangeEnd);
		List<HabitEntry> entries = habitEntryRepository
				.findAllByUserIdAndLocalDateBetweenOrderByLocalDateAsc(userId, windowStart, date);

		Map<UUID, Task> tasksById = new HashMap<>();
		taskRepository.findAllByUserIdOrderByCreatedAtDesc(userId)
				.forEach(task -> tasksById.put(task.getId(), task));
		Map<UUID, UUID> areaToGoal = new HashMap<>();
		areaRepository.findAllByUserId(userId).forEach(area -> areaToGoal.put(area.getId(), area.getGoalId()));

		Map<LocalDate, DayActivity> activityByDate = new HashMap<>();
		for (WorkSession session : sessions) {
			if (session.getStatus() != CompletionStatus.COMPLETED || session.getDurationMinutes() == null) {
				continue;
			}
			LocalDate day = session.getStartedAt().atZone(zone).toLocalDate();
			DayActivity activity = activityByDate.computeIfAbsent(day, key -> new DayActivity());
			activity.workMinutes += session.getDurationMinutes();
			collectGoal(session.getTaskId(), tasksById, areaToGoal, activity.goals);
		}
		for (Task task : completedTasks) {
			if (task.getCompletedAt() == null) {
				continue;
			}
			LocalDate day = task.getCompletedAt().atZone(zone).toLocalDate();
			DayActivity activity = activityByDate.computeIfAbsent(day, key -> new DayActivity());
			activity.completedTasks++;
			collectGoal(task.getId(), tasksById, areaToGoal, activity.goals);
		}
		for (HabitEntry entry : entries) {
			if (entry.getStatus() != HabitEntryStatus.DONE && entry.getStatus() != HabitEntryStatus.MINIMUM) {
				continue;
			}
			DayActivity activity = activityByDate.computeIfAbsent(entry.getLocalDate(), key -> new DayActivity());
			activity.completedHabits++;
		}

		DayActivity today = activityByDate.getOrDefault(date, new DayActivity());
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
				rollingAverage(previousScores, momentum.score(), 7),
				rollingAverage(previousScores, momentum.score(), 14),
				rollingAverage(previousScores, momentum.score(), 30),
				properties.getAlgorithmVersion());

		return snapshotRepository.save(snapshot);
	}

	private void collectGoal(UUID taskId, Map<UUID, Task> tasksById, Map<UUID, UUID> areaToGoal,
			Set<UUID> goals) {
		if (taskId == null) {
			return;
		}
		Task task = tasksById.get(taskId);
		if (task == null || task.getAreaId() == null) {
			return;
		}
		UUID goalId = areaToGoal.get(task.getAreaId());
		if (goalId != null) {
			goals.add(goalId);
		}
	}

	private boolean isActive(DayActivity activity) {
		return activity != null
				&& (activity.workMinutes > 0 || activity.completedTasks > 0 || activity.completedHabits > 0);
	}

	private double rollingAverage(List<Integer> previousScores, int currentScore, int window) {
		List<Integer> relevant = previousScores.size() >= window - 1
				? previousScores.subList(previousScores.size() - (window - 1), previousScores.size())
				: previousScores;
		List<Integer> all = new ArrayList<>(relevant);
		all.add(currentScore);
		return all.stream().mapToInt(Integer::intValue).average().orElse(currentScore);
	}

	private ZoneId userZone(UUID userId) {
		User user = userRepository.findById(userId)
				.orElseThrow(() -> new UserNotFoundException(userId));
		return ZoneId.of(user.getTimezone());
	}

	private static class DayActivity {

		int workMinutes;
		int completedTasks;
		int completedHabits;
		final Set<UUID> goals = new HashSet<>();
	}
}
