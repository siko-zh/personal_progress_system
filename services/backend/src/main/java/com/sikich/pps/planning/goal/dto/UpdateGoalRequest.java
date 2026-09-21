package com.sikich.pps.planning.goal.dto;

import java.time.LocalDate;

import jakarta.validation.constraints.Size;

import com.sikich.pps.planning.goal.GoalPriority;
import com.sikich.pps.planning.goal.GoalStatus;

public record UpdateGoalRequest(
		@Size(max = 255) String title,
		@Size(max = 2000) String description,
		GoalPriority priority,
		GoalStatus status,
		LocalDate startDate,
		LocalDate targetDate) {
}
