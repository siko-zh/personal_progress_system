package com.sikich.pps.progress.dto;

import java.time.LocalDate;
import java.util.List;

import com.sikich.pps.progress.HistoryRange;

public record HistoryResponse(
		HistoryRange range,
		LocalDate from,
		LocalDate to,
		int workMinutes,
		int sessions,
		int tasksCompleted,
		int habitsLogged,
		int resultsRecorded,
		List<AreaHistory> byArea,
		ProgressBaseline baseline) {
}
