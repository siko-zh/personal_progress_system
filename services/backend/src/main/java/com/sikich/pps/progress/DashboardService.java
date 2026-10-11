package com.sikich.pps.progress;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.planning.area.Area;
import com.sikich.pps.planning.area.AreaRepository;
import com.sikich.pps.planning.goal.Goal;
import com.sikich.pps.planning.goal.GoalRepository;
import com.sikich.pps.planning.task.Task;
import com.sikich.pps.planning.task.TaskRepository;
import com.sikich.pps.planning.task.TaskStatus;
import com.sikich.pps.planning.task.dto.TaskResponse;
import com.sikich.pps.progress.dto.ActiveSessionBlock;
import com.sikich.pps.progress.dto.CapacityBlock;
import com.sikich.pps.progress.dto.CapacityLevel;
import com.sikich.pps.progress.dto.DashboardTodayResponse;
import com.sikich.pps.progress.dto.MomentumBlock;
import com.sikich.pps.progress.dto.MomentumDetailResponse;
import com.sikich.pps.progress.dto.TodayHabitBlock;
import com.sikich.pps.tracking.habit.Habit;
import com.sikich.pps.tracking.habit.HabitEntry;
import com.sikich.pps.tracking.habit.HabitEntryRepository;
import com.sikich.pps.tracking.habit.HabitEntryStatus;
import com.sikich.pps.tracking.habit.HabitRepository;
import com.sikich.pps.tracking.habit.MeasurementType;
import com.sikich.pps.tracking.worksession.CompletionStatus;
import com.sikich.pps.tracking.worksession.WorkSession;
import com.sikich.pps.tracking.worksession.WorkSessionRepository;

@Service
@Transactional
public class DashboardService {

	private final MomentumDetailService momentumDetailService;
	private final TaskRepository taskRepository;
	private final WorkSessionRepository workSessionRepository;
	private final DailyActivityService activityService;
	private final HabitRepository habitRepository;
	private final HabitEntryRepository habitEntryRepository;
	private final AreaRepository areaRepository;
	private final GoalRepository goalRepository;

	public DashboardService(MomentumDetailService momentumDetailService,
			TaskRepository taskRepository, WorkSessionRepository workSessionRepository,
			DailyActivityService activityService, HabitRepository habitRepository,
			HabitEntryRepository habitEntryRepository, AreaRepository areaRepository,
			GoalRepository goalRepository) {
		this.momentumDetailService = momentumDetailService;
		this.taskRepository = taskRepository;
		this.workSessionRepository = workSessionRepository;
		this.activityService = activityService;
		this.habitRepository = habitRepository;
		this.habitEntryRepository = habitEntryRepository;
		this.areaRepository = areaRepository;
		this.goalRepository = goalRepository;
	}

	public DashboardTodayResponse today(UUID userId) {
		ZoneId zone = activityService.userZone(userId);
		LocalDate today = LocalDate.now(zone);

		MomentumDetailResponse momentum = momentumDetailService.currentMomentum(userId);

		List<TaskResponse> todayTasks = taskRepository.findAllByUserIdOrderByCreatedAtDesc(userId).stream()
				.filter(task -> isTodayTask(task, today, zone))
				.map(TaskResponse::from)
				.toList();

		List<TodayHabitBlock> todayHabits = todayHabits(userId, today, zone);

		ActiveSessionBlock activeSession = workSessionRepository
				.findByUserIdAndStatus(userId, CompletionStatus.RUNNING)
				.map(session -> activeSessionBlock(session, userId))
				.orElse(null);

		return new DashboardTodayResponse(
				today,
				new MomentumBlock(momentum.score(), momentum.weekChange(), momentum.streak(),
						momentum.trend7d()),
				todayTasks,
				todayHabits,
				activeSession,
				new CapacityBlock(CapacityLevel.UNKNOWN,
						"Connect health data for capacity insights"));
	}

	private List<TodayHabitBlock> todayHabits(UUID userId, LocalDate today, ZoneId zone) {
		List<Habit> habits = habitRepository.findAllByUserIdAndActiveOrderByCreatedAtDesc(userId, true);
		if (habits.isEmpty()) {
			return List.of();
		}

		Map<UUID, String> goalTitles = new HashMap<>();
		goalRepository.findAllByUserIdOrderByCreatedAtDesc(userId)
				.forEach(goal -> goalTitles.put(goal.getId(), goal.getTitle()));
		Map<UUID, Area> areasById = new HashMap<>();
		areaRepository.findAllByUserId(userId).forEach(area -> areasById.put(area.getId(), area));

		Instant dayStart = today.atStartOfDay(zone).toInstant();
		Instant dayEnd = today.plusDays(1).atStartOfDay(zone).toInstant();
		Map<UUID, Integer> minutesByHabit = new HashMap<>();
		Map<UUID, Integer> sessionCountByHabit = new HashMap<>();
		workSessionRepository.findAllByUserIdAndStartedAtBetweenOrderByStartedAtAsc(userId, dayStart, dayEnd)
				.stream()
				.filter(session -> session.getStatus() == CompletionStatus.COMPLETED
						&& session.getHabitId() != null)
				.forEach(session -> {
					sessionCountByHabit.merge(session.getHabitId(), 1, Integer::sum);
					if (session.getDurationMinutes() != null) {
						minutesByHabit.merge(session.getHabitId(),
								session.getDurationMinutes(), Integer::sum);
					}
				});

		Map<UUID, HabitEntry> entriesByHabit = new HashMap<>();
		habitEntryRepository.findAllByUserIdAndLocalDateBetweenOrderByLocalDateAsc(userId, today, today)
				.forEach(entry -> entriesByHabit.put(entry.getHabitId(), entry));

		return habits.stream()
				.map(habit -> toHabitBlock(habit, goalTitles, areasById, minutesByHabit,
						sessionCountByHabit, entriesByHabit))
				.toList();
	}

	private TodayHabitBlock toHabitBlock(Habit habit, Map<UUID, String> goalTitles,
			Map<UUID, Area> areasById, Map<UUID, Integer> minutesByHabit,
			Map<UUID, Integer> sessionCountByHabit, Map<UUID, HabitEntry> entriesByHabit) {
		UUID goalId = habit.getGoalId();
		String goalTitle = goalId == null ? null : goalTitles.get(goalId);
		Area area = habit.getAreaId() == null ? null : areasById.get(habit.getAreaId());
		if (goalId == null && area != null) {
			goalId = area.getGoalId();
			goalTitle = goalId == null ? null : goalTitles.get(goalId);
		}
		HabitEntry entry = entriesByHabit.get(habit.getId());
		int todayValue = todayValue(habit, entry, minutesByHabit, sessionCountByHabit);
		return new TodayHabitBlock(
				habit.getId(),
				goalId,
				goalTitle,
				habit.getAreaId(),
				area == null ? null : area.getTitle(),
				habit.getTitle(),
				habit.getMeasurementType(),
				habit.getNormalTarget(),
				habit.getMinimumTarget(),
				habit.getTargetUnit() == null ? null : habit.getTargetUnit().name(),
				todayValue,
				entry == null ? null : entry.getStatus(),
				entry == null ? null : entry.getSkipReason() == null ? null : entry.getSkipReason().name());
	}

	/**
	 * TIME uses session minutes. COUNT uses count-based values (entry value or
	 * completed session count), never duration minutes. BOOLEAN is 1 when done.
	 */
	private int todayValue(Habit habit, HabitEntry entry, Map<UUID, Integer> minutesByHabit,
			Map<UUID, Integer> sessionCountByHabit) {
		Integer entryValue = entry == null ? null : entry.getValue();
		switch (habit.getMeasurementType()) {
			case BOOLEAN, OPTIONAL_RESULT -> {
				boolean done = entry != null
						&& (entry.getStatus() == HabitEntryStatus.DONE
								|| entry.getStatus() == HabitEntryStatus.MINIMUM);
				return done ? 1 : 0;
			}
			case COUNT -> {
				int sessions = sessionCountByHabit.getOrDefault(habit.getId(), 0);
				return entryValue != null ? Math.max(entryValue, sessions) : sessions;
			}
			case TIME -> {
				int minutes = minutesByHabit.getOrDefault(habit.getId(), 0);
				return entryValue != null ? Math.max(minutes, entryValue) : minutes;
			}
			default -> {
				int minutes = minutesByHabit.getOrDefault(habit.getId(), 0);
				return entryValue != null ? Math.max(minutes, entryValue) : minutes;
			}
		}
	}

	private ActiveSessionBlock activeSessionBlock(WorkSession session, UUID userId) {
		String taskTitle = null;
		Integer plannedMinutes = null;
		if (session.getTaskId() != null) {
			Task task = taskRepository.findByIdAndUserId(session.getTaskId(), userId).orElse(null);
			if (task != null) {
				taskTitle = task.getTitle();
				plannedMinutes = task.getEstimatedMinutes();
			}
		}
		String habitTitle = null;
		UUID goalId = null;
		if (session.getHabitId() != null) {
			Habit habit = habitRepository.findByIdAndUserId(session.getHabitId(), userId).orElse(null);
			if (habit != null) {
				habitTitle = habit.getTitle();
				goalId = habit.getGoalId();
				if (plannedMinutes == null && habit.getMeasurementType() == MeasurementType.TIME) {
					plannedMinutes = habit.getNormalTarget();
				}
				if (goalId == null && habit.getAreaId() != null) {
					goalId = areaRepository.findByIdAndUserId(habit.getAreaId(), userId)
							.map(Area::getGoalId)
							.orElse(null);
				}
			}
		}
		String goalTitle = null;
		if (goalId != null) {
			goalTitle = goalRepository.findByIdAndUserId(goalId, userId)
					.map(Goal::getTitle)
					.orElse(null);
		}
		return new ActiveSessionBlock(
				session.getId(),
				session.getTaskId(),
				taskTitle,
				session.getHabitId(),
				habitTitle,
				session.getTitle(),
				goalId,
				goalTitle,
				session.getPlannedMinutes() != null ? session.getPlannedMinutes() : plannedMinutes,
				session.getStartedAt(),
				session.getFocusMode(),
				session.getFocusMinutes(),
				session.getShortBreakMinutes(),
				session.getLongBreakMinutes(),
				session.getCyclesBeforeLongBreak(),
				session.getCurrentPhase(),
				session.getPhaseStartedAt(),
				session.getPhaseElapsedSeconds(),
				session.getFocusedSeconds(),
				session.getCompletedFocusCycles(),
				session.getPausedAt());
	}

	private boolean isTodayTask(Task task, LocalDate today, ZoneId zone) {
		if (task.getStatus() == TaskStatus.COMPLETED) {
			return task.getCompletedAt() != null
					&& task.getCompletedAt().atZone(zone).toLocalDate().equals(today);
		}
		if (task.getStatus() == TaskStatus.ARCHIVED || task.getStatus() == TaskStatus.CANCELLED) {
			return false;
		}
		if (task.getStatus() == TaskStatus.IN_PROGRESS) {
			return true;
		}
		if (task.getScheduledStart() == null) {
			return true;
		}
		LocalDate scheduledDay = task.getScheduledStart().atZone(zone).toLocalDate();
		return scheduledDay.equals(today);
	}
}
