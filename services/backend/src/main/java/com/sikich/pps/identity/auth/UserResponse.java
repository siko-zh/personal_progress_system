package com.sikich.pps.identity.auth;

import java.time.Instant;
import java.util.UUID;

import com.sikich.pps.identity.user.User;

public record UserResponse(UUID id, String email, String timezone, String locale, Instant createdAt) {

	public static UserResponse from(User user) {
		return new UserResponse(
				user.getId(),
				user.getEmail(),
				user.getTimezone(),
				user.getLocale(),
				user.getCreatedAt());
	}
}
