package com.sikich.pps.planning.goal;

import java.util.UUID;

public class GoalNotFoundException extends RuntimeException {

	private final UUID goalId;

	public GoalNotFoundException(UUID goalId) {
		super("Goal not found: " + goalId);
		this.goalId = goalId;
	}

	public UUID getGoalId() {
		return goalId;
	}
}
