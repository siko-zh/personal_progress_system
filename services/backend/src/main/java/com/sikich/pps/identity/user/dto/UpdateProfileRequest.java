package com.sikich.pps.identity.user.dto;

import jakarta.validation.constraints.Size;

public record UpdateProfileRequest(
		@Size(max = 255) String displayName,
		@Size(max = 64) String planningMode,
		@Size(max = 64) String preferredFeedbackStyle,
		String defaultSessionLengths,
		String defaultMinimumEffort) {
}
