package com.sikich.pps.analytics.weeklyreport;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.analytics.weeklyreport.dto.TimeAllocation;
import com.sikich.pps.identity.user.User;
import com.sikich.pps.identity.user.UserRepository;
import com.sikich.pps.planning.area.Area;
import com.sikich.pps.planning.area.AreaRepository;
import com.sikich.pps.planning.goal.GoalRepository;
import com.sikich.pps.planning.task.Task;
import com.sikich.pps.planning.task.TaskRepository;
import com.sikich.pps.shared.error.UserNotFoundException;
import com.sikich.pps.tracking.worksession.CompletionStatus;
import com.sikich.pps.tracking.worksession.WorkSession;
import com.sikich.pps.tracking.worksession.WorkSessionRepository;

@Service
@Transactional(readOnly = true)
public class TimeAllocationService {

	private final UserRepository userRepository;
	private final WorkSessionRepository workSessionRepository;
	private final TaskRepository taskRepository;
	private final AreaRepository areaRepository;
	private final GoalRepository goalRepository;

	public TimeAllocationService(UserRepository userRepository, WorkSessionRepository workSessionRepository,
			TaskRepository taskRepository, AreaRepository areaRepository, GoalRepository goalRepository) {
		this.userRepository = userRepository;
		this.workSessionRepository = workSessionRepository;
		this.taskRepository = taskRepository;
		this.areaRepository = areaRepository;
		this.goalRepository = goalRepository;
	}

	public List<TimeAllocation> allocation(UUID userId, LocalDate from, LocalDate to) {
		User user = userRepository.findById(userId)
				.orElseThrow(() -> new UserNotFoundException(userId));
		ZoneId zone = ZoneId.of(user.getTimezone());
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

		List<TimeAllocation> allocations = new ArrayList<>();
		for (Map.Entry<UUID, Bucket> entry : buckets.entrySet()) {
			Area area = entry.getKey() == null ? null : areasById.get(entry.getKey());
			Bucket bucket = entry.getValue();
			UUID goalId = area == null ? null : area.getGoalId();
			allocations.add(new TimeAllocation(
					entry.getKey(),
					area == null ? null : area.getTitle(),
					goalId,
					goalId == null ? null : goalTitles.get(goalId),
					bucket.workMinutes,
					bucket.sessions,
					bucket.tasksCompleted));
		}
		allocations.sort(Comparator.comparingInt(TimeAllocation::workMinutes).reversed());
		return allocations;
	}

	private Bucket bucketFor(Map<UUID, Bucket> buckets, UUID areaId) {
		return buckets.computeIfAbsent(areaId, key -> new Bucket());
	}

	private static class Bucket {

		int workMinutes;
		int sessions;
		int tasksCompleted;
	}
}
