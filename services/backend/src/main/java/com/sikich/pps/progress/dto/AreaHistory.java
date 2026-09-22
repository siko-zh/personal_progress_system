package com.sikich.pps.progress.dto;

import java.util.UUID;

public record AreaHistory(
		UUID areaId,
		String areaTitle,
		UUID goalId,
		String goalTitle,
		int workMinutes,
		int sessions,
		int tasksCompleted) {
}
