package com.sikich.pps.progress;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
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
import com.sikich.pps.planning.area.AreaRepository;
import com.sikich.pps.planning.task.Task;
import com.sikich.pps.planning.task.TaskRepository;
import com.sikich.pps.shared.error.UserNotFoundException;
import com.sikich.pps.tracking.habit.Habit;
import com.sikich.pps.tracking.habit.HabitEntry;
import com.sikich.pps.tracking.habit.HabitEntryRepository;
import com.sikich.pps.tracking.habit.HabitEntryStatus;
import com.sikich.pps.tracking.habit.HabitRepository;
import com.sikich.pps.tracking.worksession.CompletionStatus;
import com.sikich.pps.tracking.worksession.WorkSession;
import com.sikich.pps.tracking.worksession.WorkSessionRepository;

@Service
@Transactional(readOnly = true)
public class DailyActivityService {

	private final UserRepository userRepository;
	private final WorkSessionRepository workSessionRepository;
	private final TaskRepository taskRepository;
	private final HabitEntryRepository habitEntryRepository;
	private final AreaRepository areaRepository;
	private final HabitRepository habitRepository;

	public DailyActivityService(UserRepository userRepository, WorkSessionRepository workSessionRepository,
			TaskRepository taskRepository, HabitEntryRepository habitEntryRepository,
			AreaRepository areaRepository, HabitRepository habitRepository) {
		this.userRepository = userRepository;
		this.workSessionRepository = workSessionRepository;
		this.taskRepository = taskRepository;
		this.habitEntryRepository = habitEntryRepository;
		this.areaRepository = areaRepository;
		this.habitRepository = habitRepository;
	}

	public ZoneId userZone(UUID userId) {
		User user = userRepository.findById(userId)
				.orElseThrow(() -> new UserNotFoundException(userId));
		return ZoneId.of(user.getTimezone());
	}

	public Map<LocalDate, DailyActivity> loadActivityBetween(UUID userId, LocalDate from, LocalDate to) {
		ZoneId zone = userZone(userId);
		Instant rangeStart = from.atStartOfDay(zone).toInstant();
		Instant rangeEnd = to.plusDays(1).atStartOfDay(zone).toInstant();

		List<WorkSession> sessions = workSessionRepository
				.findAllByUserIdAndStartedAtBetweenOrderByStartedAtAsc(userId, rangeStart, rangeEnd);
		List<Task> completedTasks = taskRepository
				.findAllByUserIdAndCompletedAtBetween(userId, rangeStart, rangeEnd);
		List<HabitEntry> entries = habitEntryRepository
				.findAllByUserIdAndLocalDateBetweenOrderByLocalDateAsc(userId, from, to);

		Map<UUID, Task> tasksById = new HashMap<>();
		taskRepository.findAllByUserIdOrderByCreatedAtDesc(userId)
				.forEach(task -> tasksById.put(task.getId(), task));
		Map<UUID, UUID> areaToGoal = new HashMap<>();
		areaRepository.findAllByUserId(userId).forEach(area -> areaToGoal.put(area.getId(), area.getGoalId()));
		Map<UUID, Habit> habitsById = new HashMap<>();
		habitRepository.findAllByUserIdOrderByCreatedAtDesc(userId)
				.forEach(habit -> habitsById.put(habit.getId(), habit));

		Map<LocalDate, DailyActivity> activityByDate = new HashMap<>();
		for (WorkSession session : sessions) {
			if (session.getStatus() != CompletionStatus.COMPLETED || session.getDurationMinutes() == null) {
				continue;
			}
			LocalDate day = session.getStartedAt().atZone(zone).toLocalDate();
			DailyActivity activity = activityByDate.computeIfAbsent(day, key -> new DailyActivity());
			activity.workMinutes += session.getDurationMinutes();
			collectGoal(session.getTaskId(), tasksById, areaToGoal, activity.goals);
			collectHabitGoal(session.getHabitId(), habitsById, areaToGoal, activity.goals);
		}
		for (Task task : completedTasks) {
			if (task.getCompletedAt() == null) {
				continue;
			}
			LocalDate day = task.getCompletedAt().atZone(zone).toLocalDate();
			DailyActivity activity = activityByDate.computeIfAbsent(day, key -> new DailyActivity());
			activity.completedTasks++;
			collectGoal(task.getId(), tasksById, areaToGoal, activity.goals);
		}
		for (HabitEntry entry : entries) {
			if (entry.getStatus() != HabitEntryStatus.DONE && entry.getStatus() != HabitEntryStatus.MINIMUM) {
				continue;
			}
			DailyActivity activity = activityByDate.computeIfAbsent(entry.getLocalDate(), key -> new DailyActivity());
			activity.completedHabits++;
		}
		return activityByDate;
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

	private void collectHabitGoal(UUID habitId, Map<UUID, Habit> habitsById, Map<UUID, UUID> areaToGoal,
			Set<UUID> goals) {
		if (habitId == null) {
			return;
		}
		Habit habit = habitsById.get(habitId);
		if (habit == null) {
			return;
		}
		UUID goalId = habit.getGoalId();
		if (goalId == null && habit.getAreaId() != null) {
			goalId = areaToGoal.get(habit.getAreaId());
		}
		if (goalId != null) {
			goals.add(goalId);
		}
	}
}
