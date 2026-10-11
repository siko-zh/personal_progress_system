package com.sikich.pps.tracking.worksession;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.planning.area.Area;
import com.sikich.pps.planning.area.AreaRepository;
import com.sikich.pps.planning.goal.Goal;
import com.sikich.pps.planning.goal.GoalRepository;
import com.sikich.pps.planning.task.Task;
import com.sikich.pps.planning.task.TaskNotFoundException;
import com.sikich.pps.planning.task.TaskRepository;
import com.sikich.pps.tracking.habit.Habit;
import com.sikich.pps.tracking.habit.HabitNotFoundException;
import com.sikich.pps.tracking.habit.HabitRepository;
import com.sikich.pps.tracking.habit.MeasurementType;
import com.sikich.pps.tracking.worksession.dto.CompleteSessionRequest;
import com.sikich.pps.tracking.worksession.dto.ManualSessionRequest;
import com.sikich.pps.tracking.worksession.dto.StartSessionRequest;
import com.sikich.pps.tracking.worksession.dto.WorkSessionListItem;
import com.sikich.pps.tracking.worksession.dto.WorkSessionResponse;

@Service
@Transactional
public class WorkSessionService {

	private final WorkSessionRepository workSessionRepository;
	private final TaskRepository taskRepository;
	private final HabitRepository habitRepository;
	private final AreaRepository areaRepository;
	private final GoalRepository goalRepository;

	public WorkSessionService(WorkSessionRepository workSessionRepository, TaskRepository taskRepository,
			HabitRepository habitRepository, AreaRepository areaRepository, GoalRepository goalRepository) {
		this.workSessionRepository = workSessionRepository;
		this.taskRepository = taskRepository;
		this.habitRepository = habitRepository;
		this.areaRepository = areaRepository;
		this.goalRepository = goalRepository;
	}

	public WorkSessionResponse startSession(UUID userId, StartSessionRequest request) {
		workSessionRepository.findByUserIdAndStatus(userId, CompletionStatus.RUNNING)
				.ifPresent(active -> {
					throw new SessionAlreadyActiveException();
				});

		UUID taskId = request.taskId();
		Task task = null;
		if (taskId != null) {
			task = taskRepository.findByIdAndUserId(taskId, userId)
					.orElseThrow(() -> new TaskNotFoundException(taskId));
		}
		UUID requestedHabitId = request.habitId() != null
				? request.habitId()
				: task == null ? null : task.getHabitId();
		Habit habit = requireHabitOfUser(userId, requestedHabitId);
		UUID habitId = habit == null ? null : habit.getId();
		String title = normalizedTitle(request.title());
		if (title == null && task != null) {
			title = task.getTitle();
		}
		if (title == null && habit != null) {
			title = habit.getTitle();
		}
		Integer plannedMinutes = request.plannedMinutes();
		if (plannedMinutes == null && task != null) {
			plannedMinutes = task.getEstimatedMinutes();
		}
		if (plannedMinutes == null && habit != null
				&& habit.getMeasurementType() == MeasurementType.TIME) {
			plannedMinutes = habit.getNormalTarget();
		}

		try {
			WorkSession session = new WorkSession(
					UUID.randomUUID(), userId, taskId, habitId, title, Instant.now(),
					TrackingMethod.TIMER,
					request.mode() != null ? request.mode() : FocusSessionMode.SIMPLE,
					plannedMinutes,
					request.focusMinutes() != null ? request.focusMinutes() : 25,
					request.shortBreakMinutes() != null ? request.shortBreakMinutes() : 5,
					request.longBreakMinutes() != null ? request.longBreakMinutes() : 15,
					request.cyclesBeforeLongBreak() != null ? request.cyclesBeforeLongBreak() : 4);

			return WorkSessionResponse.from(workSessionRepository.save(session));
		}
		catch (IllegalArgumentException exception) {
			throw new InvalidSessionDataException(exception.getMessage());
		}
	}

	public WorkSessionResponse completeSession(UUID userId, UUID id, CompleteSessionRequest request) {
		WorkSession session = workSessionRepository.findByIdAndUserId(id, userId)
				.orElseThrow(() -> new SessionNotFoundException(id));

		if (session.getStatus() != CompletionStatus.RUNNING) {
			throw new SessionNotActiveException(id);
		}

		try {
			session.complete(Instant.now(), request.resultNote());
		}
		catch (IllegalArgumentException exception) {
			throw new InvalidSessionDataException(exception.getMessage());
		}

		if (Boolean.TRUE.equals(request.completeTask()) && session.getTaskId() != null) {
			Task task = taskRepository.findByIdAndUserId(session.getTaskId(), userId)
					.orElseThrow(() -> new TaskNotFoundException(session.getTaskId()));
			task.complete();
			taskRepository.save(task);
		}

		return WorkSessionResponse.from(workSessionRepository.save(session));
	}

	@Transactional(readOnly = true)
	public List<WorkSessionListItem> listSessions(UUID userId, int limit) {
		int effectiveLimit = Math.min(200, Math.max(1, limit));
		List<WorkSession> sessions = workSessionRepository.findAllByUserIdOrderByStartedAtDesc(userId);
		Map<UUID, Task> tasksById = taskRepository.findAllByUserIdOrderByCreatedAtDesc(userId)
				.stream()
				.collect(Collectors.toMap(Task::getId, task -> task, (first, second) -> first));
		Map<UUID, Habit> habitsById = habitRepository.findAllByUserIdOrderByCreatedAtDesc(userId)
				.stream()
				.collect(Collectors.toMap(Habit::getId, habit -> habit, (first, second) -> first));
		Map<UUID, String> goalTitles = goalRepository.findAllByUserIdOrderByCreatedAtDesc(userId)
				.stream()
				.collect(Collectors.toMap(Goal::getId, Goal::getTitle, (first, second) -> first));
		Map<UUID, UUID> areaGoals = areaRepository.findAllByUserId(userId)
				.stream()
				.collect(Collectors.toMap(Area::getId, Area::getGoalId, (first, second) -> first));

		return sessions.stream()
				.limit(effectiveLimit)
				.map(session -> {
					Task task = session.getTaskId() == null ? null : tasksById.get(session.getTaskId());
					Habit habit = session.getHabitId() == null ? null : habitsById.get(session.getHabitId());
					UUID goalId = task == null || task.getAreaId() == null
							? null
							: areaGoals.get(task.getAreaId());
					if (goalId == null && habit != null) {
						goalId = habit.getGoalId();
					}
					if (goalId == null && habit != null && habit.getAreaId() != null) {
						goalId = areaGoals.get(habit.getAreaId());
					}
					return WorkSessionListItem.from(
							session,
							task == null ? null : task.getTitle(),
							habit == null ? null : habit.getTitle(),
							goalId,
							goalId == null ? null : goalTitles.get(goalId));
				})
				.toList();
	}

	public void abandonSession(UUID userId, UUID id) {		WorkSession session = workSessionRepository.findByIdAndUserId(id, userId)
				.orElseThrow(() -> new SessionNotFoundException(id));

		if (session.getStatus() != CompletionStatus.RUNNING) {
			throw new SessionNotActiveException(id);
		}

		session.abandon();
		workSessionRepository.save(session);
	}

	public WorkSessionResponse pauseSession(UUID userId, UUID id) {
		return updateRunningSession(userId, id, session -> session.pause(Instant.now()));
	}

	public WorkSessionResponse resumeSession(UUID userId, UUID id) {
		return updateRunningSession(userId, id, session -> session.resume(Instant.now()));
	}

	public WorkSessionResponse advancePhase(UUID userId, UUID id) {
		return updateRunningSession(userId, id, session -> session.advancePhase(Instant.now()));
	}

	public WorkSessionResponse createManualSession(UUID userId, ManualSessionRequest request) {
		UUID taskId = request.taskId();
		if (taskId != null) {
			taskRepository.findByIdAndUserId(taskId, userId)
					.orElseThrow(() -> new TaskNotFoundException(taskId));
		}
		Habit habit = requireHabitOfUser(userId, request.habitId());
		UUID habitId = habit == null ? null : habit.getId();

		Instant startedAt = request.startedAt() != null
				? request.startedAt()
				: Instant.now().minus(request.durationMinutes(), ChronoUnit.MINUTES);
		if (startedAt.isAfter(Instant.now())) {
			throw new InvalidSessionDataException("Session cannot start in the future");
		}

		try {
			WorkSession session = new WorkSession(
					UUID.randomUUID(), userId, taskId, habitId, startedAt, TrackingMethod.MANUAL);
			session.completeManual(startedAt, request.durationMinutes(), request.resultNote());

			return WorkSessionResponse.from(workSessionRepository.save(session));
		}
		catch (IllegalArgumentException exception) {
			throw new InvalidSessionDataException(exception.getMessage());
		}
	}

	private WorkSessionResponse updateRunningSession(UUID userId, UUID id,
			java.util.function.Consumer<WorkSession> update) {
		WorkSession session = workSessionRepository.findByIdAndUserId(id, userId)
				.orElseThrow(() -> new SessionNotFoundException(id));
		if (session.getStatus() != CompletionStatus.RUNNING) {
			throw new SessionNotActiveException(id);
		}
		try {
			update.accept(session);
			return WorkSessionResponse.from(workSessionRepository.save(session));
		}
		catch (IllegalArgumentException | IllegalStateException exception) {
			throw new InvalidSessionDataException(exception.getMessage());
		}
	}

	private String normalizedTitle(String title) {
		if (title == null || title.isBlank()) {
			return null;
		}
		return title.trim();
	}

	private Habit requireHabitOfUser(UUID userId, UUID habitId) {
		if (habitId == null) {
			return null;
		}
		return habitRepository.findByIdAndUserId(habitId, userId)
				.orElseThrow(() -> new HabitNotFoundException(habitId));
	}
}
