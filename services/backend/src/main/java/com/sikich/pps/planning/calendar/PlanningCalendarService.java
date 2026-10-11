package com.sikich.pps.planning.calendar;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.identity.user.User;
import com.sikich.pps.identity.user.UserRepository;
import com.sikich.pps.planning.availability.AvailabilityRule;
import com.sikich.pps.planning.availability.AvailabilityRuleRepository;
import com.sikich.pps.planning.availability.FixedCommitment;
import com.sikich.pps.planning.availability.FixedCommitmentRepository;
import com.sikich.pps.planning.calendar.dto.CalendarDayResponse;
import com.sikich.pps.planning.calendar.dto.CalendarFixedBlock;
import com.sikich.pps.planning.calendar.dto.CalendarFreeWindow;
import com.sikich.pps.planning.calendar.dto.PlanningCalendarResponse;
import com.sikich.pps.planning.calendar.dto.ScheduleActionRequest;
import com.sikich.pps.planning.calendar.dto.TargetVersion;
import com.sikich.pps.planning.calendar.dto.UnscheduledHabit;
import com.sikich.pps.planning.task.InvalidTaskDataException;
import com.sikich.pps.planning.task.ScheduleSource;
import com.sikich.pps.planning.task.Task;
import com.sikich.pps.planning.task.TaskNotFoundException;
import com.sikich.pps.planning.task.TaskPriority;
import com.sikich.pps.planning.task.TaskRepository;
import com.sikich.pps.planning.task.TaskStatus;
import com.sikich.pps.planning.task.dto.TaskResponse;
import com.sikich.pps.shared.error.UserNotFoundException;
import com.sikich.pps.tracking.habit.Habit;
import com.sikich.pps.tracking.habit.HabitNotFoundException;
import com.sikich.pps.tracking.habit.HabitRepository;
import com.sikich.pps.tracking.habit.HabitEntryRepository;
import com.sikich.pps.tracking.habit.HabitEntryStatus;
import com.sikich.pps.tracking.habit.MeasurementType;

@Service
@Transactional
public class PlanningCalendarService {

	private static final int MAX_RANGE_DAYS = 31;

	private final PlanningConstraintEngine constraintEngine;
	private final AvailabilityRuleRepository ruleRepository;
	private final FixedCommitmentRepository commitmentRepository;
	private final TaskRepository taskRepository;
	private final HabitRepository habitRepository;
	private final UserRepository userRepository;
	private final HabitEntryRepository habitEntryRepository;

	public PlanningCalendarService(PlanningConstraintEngine constraintEngine,
			AvailabilityRuleRepository ruleRepository, FixedCommitmentRepository commitmentRepository,
			TaskRepository taskRepository, HabitRepository habitRepository, UserRepository userRepository,
			HabitEntryRepository habitEntryRepository) {
		this.constraintEngine = constraintEngine;
		this.ruleRepository = ruleRepository;
		this.commitmentRepository = commitmentRepository;
		this.taskRepository = taskRepository;
		this.habitRepository = habitRepository;
		this.userRepository = userRepository;
		this.habitEntryRepository = habitEntryRepository;
	}

	@Transactional(readOnly = true)
	public PlanningCalendarResponse calendar(UUID userId, LocalDate from, LocalDate to) {
		ZoneId zone = userZone(userId);
		if (to.isBefore(from) || to.isAfter(from.plusDays(MAX_RANGE_DAYS - 1L))) {
			throw new InvalidTaskDataException("Planning range must contain between 1 and 31 days");
		}
		List<AvailabilityRule> rules = ruleRepository
				.findAllByUserIdAndActiveOrderByDayOfWeekAscStartTimeAsc(userId, true);
		List<FixedCommitment> commitments = commitmentRepository
				.findAllByUserIdOrderByDayOfWeekAscStartTimeAsc(userId);
		Instant rangeStart = from.atStartOfDay(zone).toInstant();
		Instant rangeEnd = to.plusDays(1).atStartOfDay(zone).toInstant();
		List<Task> scheduled = taskRepository
				.findAllByUserIdAndScheduledStartBetweenOrderByScheduledStartAsc(userId, rangeStart, rangeEnd);

		List<CalendarDayResponse> days = new ArrayList<>();
		for (LocalDate date = from; !date.isAfter(to); date = date.plusDays(1)) {
			days.add(day(date, zone, rules, commitments, scheduled));
		}

		List<TaskResponse> unscheduledTasks = taskRepository.findAllByUserIdOrderByCreatedAtDesc(userId).stream()
				.filter(task -> task.getScheduledStart() == null)
				.filter(task -> task.getStatus() == TaskStatus.TODO || task.getStatus() == TaskStatus.IN_PROGRESS)
				.map(TaskResponse::from)
				.toList();
		Set<UUID> scheduledHabitIds = new HashSet<>();
		scheduled.stream().map(Task::getHabitId).filter(java.util.Objects::nonNull).forEach(scheduledHabitIds::add);
		Set<UUID> completedHabitIds = new HashSet<>();
		if (from.equals(to)) {
			habitEntryRepository.findAllByUserIdAndLocalDateBetweenOrderByLocalDateAsc(userId, from, to).stream()
					.filter(entry -> entry.getStatus() == HabitEntryStatus.DONE
							|| entry.getStatus() == HabitEntryStatus.MINIMUM)
					.map(entry -> entry.getHabitId())
					.forEach(completedHabitIds::add);
		}
		List<UnscheduledHabit> unscheduledHabits = habitRepository
				.findAllByUserIdAndActiveOrderByCreatedAtDesc(userId, true).stream()
				.filter(habit -> !scheduledHabitIds.contains(habit.getId()))
				.filter(habit -> !completedHabitIds.contains(habit.getId()))
				.map(this::toUnscheduledHabit)
				.toList();

		return new PlanningCalendarResponse(from, to, zone.getId(), days, unscheduledTasks, unscheduledHabits);
	}

	public TaskResponse schedule(UUID userId, ScheduleActionRequest request) {
		if ((request.taskId() == null) == (request.habitId() == null)) {
			throw new InvalidTaskDataException("Exactly one of taskId or habitId must be provided");
		}
		ZoneId zone = userZone(userId);
		if (!request.endTime().isAfter(request.startTime())) {
			throw new InvalidTaskDataException("Scheduled action must end after it starts");
		}
		Instant start = request.date().atTime(request.startTime()).atZone(zone).toInstant();
		Instant end = request.date().atTime(request.endTime()).atZone(zone).toInstant();

		Task task = request.taskId() == null ? newTaskForHabit(userId, request) : taskRepository
				.findByIdAndUserId(request.taskId(), userId)
				.orElseThrow(() -> new TaskNotFoundException(request.taskId()));
		validatePlacement(userId, task.getId(), start, end, zone);
		try {
			task.schedule(start, end, ScheduleSource.MANUAL);
			return TaskResponse.from(taskRepository.save(task));
		}
		catch (IllegalArgumentException exception) {
			throw new InvalidTaskDataException(exception.getMessage());
		}
	}

	public TaskResponse unschedule(UUID userId, UUID taskId) {
		Task task = taskRepository.findByIdAndUserId(taskId, userId)
				.orElseThrow(() -> new TaskNotFoundException(taskId));
		task.unschedule();
		return TaskResponse.from(taskRepository.save(task));
	}

	private CalendarDayResponse day(LocalDate date, ZoneId zone, List<AvailabilityRule> rules,
			List<FixedCommitment> commitments, List<Task> scheduled) {
		int weekday = date.getDayOfWeek().getValue();
		List<CalendarFixedBlock> fixed = commitments.stream()
				.filter(commitment -> commitment.getDate() != null ? commitment.getDate().equals(date)
						: commitment.getDayOfWeek() != null && commitment.getDayOfWeek() == weekday)
				.map(commitment -> new CalendarFixedBlock(commitment.getId(), commitment.getTitle(),
						commitment.getStartTime(), commitment.getEndTime(), commitment.isRecurring()))
				.toList();
		List<TaskResponse> actions = scheduled.stream()
				.filter(task -> task.getScheduledStart().atZone(zone).toLocalDate().equals(date))
				.map(TaskResponse::from)
				.toList();
		List<CalendarFreeWindow> free = constraintEngine
				.freeWindows(date, zone, rules, commitments, scheduled, null).stream()
				.map(window -> new CalendarFreeWindow(window.startTime(), window.endTime(),
						window.durationMinutes(), window.preferred()))
				.toList();
		int availableMinutes = free.stream().mapToInt(CalendarFreeWindow::durationMinutes).sum();
		boolean overloaded = scheduled.stream()
				.filter(task -> task.getScheduledStart().atZone(zone).toLocalDate().equals(date))
				.anyMatch(task -> !constraintEngine.canPlace(date,
						task.getScheduledStart().atZone(zone).toLocalTime(),
						scheduledEnd(task).atZone(zone).toLocalTime(), zone,
						rules, commitments, scheduled, task.getId()));
		return new CalendarDayResponse(date, fixed, actions, free, availableMinutes,
				overloaded);
	}

	private Instant scheduledEnd(Task task) {
		if (task.getScheduledEnd() != null) {
			return task.getScheduledEnd();
		}
		return task.getScheduledStart().plusSeconds(60L * (task.getEstimatedMinutes() == null
				? 60 : task.getEstimatedMinutes()));
	}

	private void validatePlacement(UUID userId, UUID excludedTaskId, Instant start, Instant end, ZoneId zone) {
		LocalDate date = start.atZone(zone).toLocalDate();
		List<AvailabilityRule> rules = ruleRepository
				.findAllByUserIdAndActiveOrderByDayOfWeekAscStartTimeAsc(userId, true);
		List<FixedCommitment> commitments = commitmentRepository
				.findAllByUserIdOrderByDayOfWeekAscStartTimeAsc(userId);
		Instant dayStart = date.atStartOfDay(zone).toInstant();
		Instant dayEnd = date.plusDays(1).atStartOfDay(zone).toInstant();
		List<Task> tasks = taskRepository
				.findAllByUserIdAndScheduledStartBetweenOrderByScheduledStartAsc(userId, dayStart, dayEnd);
		boolean valid = constraintEngine.canPlace(date, start.atZone(zone).toLocalTime(),
				end.atZone(zone).toLocalTime(), zone, rules, commitments, tasks, excludedTaskId);
		if (!valid) {
			throw new InvalidTaskDataException(
					"Scheduled action must fit planning availability without conflicts");
		}
	}

	private Task newTaskForHabit(UUID userId, ScheduleActionRequest request) {
		Habit habit = habitRepository.findByIdAndUserId(request.habitId(), userId)
				.orElseThrow(() -> new HabitNotFoundException(request.habitId()));
		TargetVersion version = request.targetVersion() != null ? request.targetVersion() : TargetVersion.NORMAL;
		Integer minutes = targetMinutes(habit, version);
		if (minutes != null && java.time.Duration.between(request.startTime(), request.endTime()).toMinutes() < minutes) {
			throw new InvalidTaskDataException("Selected slot is shorter than the requested target version");
		}
		return new Task(UUID.randomUUID(), userId, habit.getAreaId(), habit.getId(), habit.getTitle(), null,
				null, minutes, habit.getMinimumTarget(), null, null,
				TaskPriority.valueOf(habit.getPriority().name()), null);
	}

	private Integer targetMinutes(Habit habit, TargetVersion version) {
		if (habit.getMeasurementType() != MeasurementType.TIME) {
			return 30;
		}
		Integer value = version == TargetVersion.MINIMUM ? habit.getMinimumTarget() : habit.getNormalTarget();
		if (value == null) {
			throw new InvalidTaskDataException("Habit does not define the requested target version");
		}
		return value;
	}

	private UnscheduledHabit toUnscheduledHabit(Habit habit) {
		return new UnscheduledHabit(habit.getId(), habit.getTitle(), habit.getNormalTarget(),
				habit.getMinimumTarget(), habit.getTargetUnit() == null ? null : habit.getTargetUnit().name(),
				habit.getPriority().name());
	}

	private ZoneId userZone(UUID userId) {
		User user = userRepository.findById(userId).orElseThrow(() -> new UserNotFoundException(userId));
		return ZoneId.of(user.getTimezone());
	}
}
