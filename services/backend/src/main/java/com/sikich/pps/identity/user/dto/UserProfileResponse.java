package com.sikich.pps.identity.user.dto;

import java.time.Instant;
import java.util.UUID;

import com.sikich.pps.identity.user.UserProfile;

public record UserProfileResponse(
		UUID id,
		UUID userId,
		String displayName,
		String planningMode,
		String preferredFeedbackStyle,
		String defaultSessionLengths,
		String defaultMinimumEffort,
		Instant createdAt,
		Instant updatedAt) {

	public static UserProfileResponse from(UserProfile profile) {
		return new UserProfileResponse(
				profile.getId(),
				profile.getUserId(),
				profile.getDisplayName(),
				profile.getPlanningMode(),
				profile.getPreferredFeedbackStyle(),
				profile.getDefaultSessionLengths(),
				profile.getDefaultMinimumEffort(),
				profile.getCreatedAt(),
				profile.getUpdatedAt());
	}
}
