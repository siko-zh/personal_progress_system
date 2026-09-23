package com.sikich.pps.progress.recovery.dto;

import java.util.List;

public record RecoveryStatusResponse(
		boolean active,
		List<String> reasons) {
}
