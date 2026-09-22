package com.sikich.pps.progress.dto;

import java.time.LocalDate;

public record HeatmapDay(
		LocalDate date,
		int value,
		Integer momentumScore,
		int workMinutes,
		int completedTasks,
		int completedHabits,
		Boolean minimumDay) {
}
