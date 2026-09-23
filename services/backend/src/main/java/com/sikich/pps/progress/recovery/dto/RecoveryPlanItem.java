package com.sikich.pps.progress.recovery.dto;

import java.util.UUID;

public record RecoveryPlanItem(
		UUID habitId,
		String title,
		int minutes) {
}
