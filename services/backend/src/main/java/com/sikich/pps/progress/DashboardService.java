package com.sikich.pps.progress;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.planning.task.Task;
import com.sikich.pps.planning.task.TaskRepository;
import com.sikich.pps.planning.task.TaskStatus;
import com.sikich.pps.planning.task.dto.TaskResponse;
import com.sikich.pps.progress.dto.ActiveSessionBlock;
import com.sikich.pps.progress.dto.CapacityBlock;
import com.sikich.pps.progress.dto.CapacityLevel;
import com.sikich.pps.progress.dto.DashboardTodayResponse;
import com.sikich.pps.progress.dto.MomentumBlock;
import com.sikich.pps.progress.momentum.MomentumSnapshot;
import com.sikich.pps.progress.momentum.MomentumSnapshotRepository;
import com.sikich.pps.progress.momentum.MomentumSnapshotService;
import com.sikich.pps.progress.streak.StreakService;
import com.sikich.pps.tracking.worksession.CompletionStatus;
import com.sikich.pps.tracking.worksession.WorkSessionRepository;

@Service
@Transactional
public class DashboardService {

	private final MomentumSnapshotService snapshotService;
	private final StreakService streakService;
	private final TaskRepository taskRepository;
	private final WorkSessionRepository workSessionRepository;
	private final DailyActivityService activityService;

	public DashboardService(MomentumSnapshotService snapshotService,
			StreakService streakService,
			TaskRepository taskRepository, WorkSessionRepository workSessionRepository,
			DailyActivityService activityService) {
		this.snapshotService = snapshotService;
		this.streakService = streakService;
		this.taskRepository = taskRepository;
		this.workSessionRepository = workSessionRepository;
		this.activityService = activityService;
	}

	public DashboardTodayResponse today(UUID userId) {
		ZoneId zone = activityService.userZone(userId);
		LocalDate today = LocalDate.now(zone);

		MomentumSnapshot snapshot = snapshotService.computeSnapshot(userId, today);
		MomentumSnapshot weekAgo = snapshotService.computeSnapshot(userId, today.minusDays(7));
		int weekChange = snapshot.getScore() - weekAgo.getScore();
		int streak = streakService.currentStreak(userId, today);

		List<TaskResponse> todayTasks = taskRepository.findAllByUserIdOrderByCreatedAtDesc(userId).stream()
				.filter(task -> isTodayTask(task, today, zone))
				.map(TaskResponse::from)
				.toList();

		ActiveSessionBlock activeSession = workSessionRepository
				.findByUserIdAndStatus(userId, CompletionStatus.RUNNING)
				.map(session -> new ActiveSessionBlock(
						session.getId(), session.getTaskId(), session.getStartedAt()))
				.orElse(null);

		return new DashboardTodayResponse(
				today,
				new MomentumBlock(snapshot.getScore(), weekChange, streak, snapshot.getTrend7d()),
				todayTasks,
				activeSession,
				new CapacityBlock(CapacityLevel.UNKNOWN,
						"Connect health data for capacity insights"));
	}

	private boolean isTodayTask(Task task, LocalDate today, ZoneId zone) {
		if (task.getStatus() == TaskStatus.ARCHIVED
				|| task.getStatus() == TaskStatus.COMPLETED
				|| task.getStatus() == TaskStatus.CANCELLED) {
			return false;
		}
		if (task.getStatus() == TaskStatus.IN_PROGRESS) {
			return true;
		}
		if (task.getScheduledStart() == null) {
			return false;
		}
		LocalDate scheduledDay = task.getScheduledStart().atZone(zone).toLocalDate();
		return scheduledDay.equals(today);
	}
}
