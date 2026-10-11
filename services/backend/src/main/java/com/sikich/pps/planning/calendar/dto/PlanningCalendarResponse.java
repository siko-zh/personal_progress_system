package com.sikich.pps.planning.calendar.dto;

import java.time.LocalDate;
import java.util.List;

import com.sikich.pps.planning.task.dto.TaskResponse;

public record PlanningCalendarResponse(LocalDate from, LocalDate to, String timezone,
		List<CalendarDayResponse> days, List<TaskResponse> unscheduledTasks,
		List<UnscheduledHabit> unscheduledHabits) {
}
