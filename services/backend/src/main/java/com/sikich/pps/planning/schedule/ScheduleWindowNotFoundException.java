package com.sikich.pps.planning.schedule;

import java.util.UUID;

public class ScheduleWindowNotFoundException extends RuntimeException {

	public ScheduleWindowNotFoundException(UUID id) {
		super("Schedule window not found: " + id);
	}
}
