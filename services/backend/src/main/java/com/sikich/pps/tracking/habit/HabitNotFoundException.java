package com.sikich.pps.tracking.habit;

import java.util.UUID;

public class HabitNotFoundException extends RuntimeException {

	public HabitNotFoundException(UUID id) {
		super("Habit not found: " + id);
	}
}
