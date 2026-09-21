package com.sikich.pps.planning.task.dto;

import java.time.Instant;
import java.util.UUID;

import com.sikich.pps.planning.task.TaskPriority;
import com.sikich.pps.planning.task.TaskStatus;
import com.sikich.pps.planning.task.TaskType;
import com.sikich.pps.tracking.skipreason.SkipReason;

import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public record UpdateTaskRequest(
		@Size(max = 255) String title,
		@Size(max = 2000) String description,
		UUID areaId,
		TaskType taskType,
		@Positive Integer estimatedMinutes,
		@Positive Integer minimumMinutes,
		Instant scheduledStart,
		Instant scheduledEnd,
		TaskPriority priority,
		TaskStatus status,
		SkipReason skipReason) {
}
