package com.sikich.pps.planning.task.dto;

import java.time.Instant;
import java.util.UUID;

import com.sikich.pps.planning.task.Task;
import com.sikich.pps.planning.task.TaskPriority;
import com.sikich.pps.planning.task.ScheduleSource;
import com.sikich.pps.planning.task.TaskStatus;
import com.sikich.pps.planning.task.TaskType;
import com.sikich.pps.tracking.skipreason.SkipReason;

public record TaskResponse(
		UUID id,
		UUID userId,
		UUID areaId,
		UUID habitId,
		String title,
		String description,
		TaskType taskType,
		Integer estimatedMinutes,
		Integer minimumMinutes,
		Instant scheduledStart,
		Instant scheduledEnd,
		ScheduleSource scheduleSource,
		TaskStatus status,
		TaskPriority priority,
		SkipReason skipReason,
		Instant completedAt,
		Instant createdAt,
		Instant updatedAt) {

	public static TaskResponse from(Task task) {
		return new TaskResponse(
				task.getId(),
				task.getUserId(),
				task.getAreaId(),
				task.getHabitId(),
				task.getTitle(),
				task.getDescription(),
				task.getTaskType(),
				task.getEstimatedMinutes(),
				task.getMinimumMinutes(),
				task.getScheduledStart(),
				task.getScheduledEnd(),
				task.getScheduleSource(),
				task.getStatus(),
				task.getPriority(),
				task.getSkipReason(),
				task.getCompletedAt(),
				task.getCreatedAt(),
				task.getUpdatedAt());
	}
}
