package com.sikich.pps.planning.calendar.dto;

import java.time.LocalTime;
import java.util.UUID;

public record CalendarFixedBlock(UUID id, String title, LocalTime startTime, LocalTime endTime,
		boolean recurring) {
}
