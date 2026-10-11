package com.sikich.pps.planning.calendar.dto;

import java.util.UUID;

public record UnscheduledHabit(UUID id, String title, Integer normalTarget, Integer minimumTarget,
		String targetUnit, String priority) {
}
