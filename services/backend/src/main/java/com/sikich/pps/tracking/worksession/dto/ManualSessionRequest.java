package com.sikich.pps.tracking.worksession.dto;

import java.time.Instant;
import java.util.UUID;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public record ManualSessionRequest(
		UUID taskId,
		UUID habitId,
		Instant startedAt,
		@NotNull @Positive @Max(1440) Integer durationMinutes,
		@Size(max = 2000) String resultNote) {
}
