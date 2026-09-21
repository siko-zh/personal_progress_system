package com.sikich.pps.planning.goal.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

import com.sikich.pps.planning.goal.Goal;
import com.sikich.pps.planning.goal.GoalPriority;
import com.sikich.pps.planning.goal.GoalStatus;

public record GoalResponse(
		UUID id,
		UUID userId,
		String title,
		String description,
		GoalStatus status,
		GoalPriority priority,
		LocalDate startDate,
		LocalDate targetDate,
		Instant createdAt,
		Instant updatedAt) {

	public static GoalResponse from(Goal goal) {
		return new GoalResponse(
				goal.getId(),
				goal.getUserId(),
				goal.getTitle(),
				goal.getDescription(),
				goal.getStatus(),
				goal.getPriority(),
				goal.getStartDate(),
				goal.getTargetDate(),
				goal.getCreatedAt(),
				goal.getUpdatedAt());
	}
}
