package com.sikich.pps.planning.goal.dto;

import java.time.LocalDate;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import com.sikich.pps.planning.goal.GoalPriority;

public record CreateGoalRequest(
		@NotBlank @Size(max = 255) String title,
		@Size(max = 2000) String description,
		GoalPriority priority,
		LocalDate startDate,
		LocalDate targetDate) {
}
