package com.sikich.pps.progress;

import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

public class DailyActivity {

	public int workMinutes;
	public int completedTasks;
	public int completedHabits;
	public final Set<UUID> goals = new HashSet<>();

	public boolean isActive() {
		return workMinutes > 0 || completedTasks > 0 || completedHabits > 0;
	}
}
