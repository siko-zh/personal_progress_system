package com.sikich.pps.planning.ai.dto;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;

public record CandidateSlot(
		UUID id,
		LocalDate date,
		LocalTime startTime,
		LocalTime endTime,
		int durationMinutes,
		double preferenceFit,
		double spacingQuality,
		List<String> reasons) {
}
