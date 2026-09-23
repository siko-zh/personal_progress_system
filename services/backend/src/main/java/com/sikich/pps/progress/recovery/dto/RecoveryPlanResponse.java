package com.sikich.pps.progress.recovery.dto;

import java.util.List;

public record RecoveryPlanResponse(
		int totalMinutes,
		List<RecoveryPlanItem> items) {
}
