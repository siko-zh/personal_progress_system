package com.sikich.pps.progress.dto;

import java.time.LocalDate;
import java.util.List;

import com.sikich.pps.planning.task.dto.TaskResponse;

public record DashboardTodayResponse(
		LocalDate date,
		MomentumBlock momentum,
		List<TaskResponse> todayTasks,
		List<TodayHabitBlock> todayHabits,
		ActiveSessionBlock activeSession,
		CapacityBlock capacity) {
}
