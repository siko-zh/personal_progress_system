package com.sikich.pps.progress.dto;

import java.time.Instant;
import java.util.UUID;

public record ActiveSessionBlock(
		UUID id,
		UUID taskId,
		Instant startedAt) {
}
