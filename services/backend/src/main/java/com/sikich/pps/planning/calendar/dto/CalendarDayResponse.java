package com.sikich.pps.planning.calendar.dto;

import java.time.LocalDate;
import java.util.List;

import com.sikich.pps.planning.task.dto.TaskResponse;

public record CalendarDayResponse(LocalDate date, List<CalendarFixedBlock> fixedCommitments,
		List<TaskResponse> scheduledActions, List<CalendarFreeWindow> freeWindows,
		int availableMinutes, boolean overloaded) {
}
