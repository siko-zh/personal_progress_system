package com.sikich.pps.planning.area.dto;

import java.time.Instant;
import java.util.UUID;

import com.sikich.pps.planning.area.Area;
import com.sikich.pps.planning.area.AreaStatus;

public record AreaResponse(
		UUID id,
		UUID goalId,
		String title,
		String description,
		int weight,
		AreaStatus status,
		Instant createdAt,
		Instant updatedAt) {

	public static AreaResponse from(Area area) {
		return new AreaResponse(
				area.getId(),
				area.getGoalId(),
				area.getTitle(),
				area.getDescription(),
				area.getWeight(),
				area.getStatus(),
				area.getCreatedAt(),
				area.getUpdatedAt());
	}
}
