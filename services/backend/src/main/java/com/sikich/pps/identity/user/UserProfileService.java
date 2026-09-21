package com.sikich.pps.identity.user;

import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.identity.user.dto.UpdateProfileRequest;
import com.sikich.pps.identity.user.dto.UserProfileResponse;

import tools.jackson.core.JacksonException;
import tools.jackson.databind.ObjectMapper;

@Service
@Transactional
public class UserProfileService {

	private final UserProfileRepository userProfileRepository;
	private final ObjectMapper objectMapper;

	public UserProfileService(UserProfileRepository userProfileRepository, ObjectMapper objectMapper) {
		this.userProfileRepository = userProfileRepository;
		this.objectMapper = objectMapper;
	}

	@Transactional(readOnly = true)
	public UserProfileResponse getProfile(UUID userId) {
		return UserProfileResponse.from(findOrCreate(userId));
	}

	public UserProfileResponse updateProfile(UUID userId, UpdateProfileRequest request) {
		UserProfile profile = findOrCreate(userId);

		validateJson(request.defaultSessionLengths(), "defaultSessionLengths");
		validateJson(request.defaultMinimumEffort(), "defaultMinimumEffort");

		profile.update(
				request.displayName(),
				request.planningMode(),
				request.preferredFeedbackStyle(),
				request.defaultSessionLengths(),
				request.defaultMinimumEffort());

		return UserProfileResponse.from(userProfileRepository.save(profile));
	}

	private UserProfile findOrCreate(UUID userId) {
		return userProfileRepository.findByUserId(userId)
				.orElseGet(() -> userProfileRepository.save(new UserProfile(UUID.randomUUID(), userId)));
	}

	private void validateJson(String value, String field) {
		if (value == null) {
			return;
		}
		try {
			objectMapper.readTree(value);
		}
		catch (JacksonException exception) {
			throw new InvalidProfileDataException("Field '" + field + "' must be valid JSON");
		}
	}
}
