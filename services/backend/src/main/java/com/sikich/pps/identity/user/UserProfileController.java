package com.sikich.pps.identity.user;

import jakarta.validation.Valid;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.sikich.pps.identity.user.dto.UpdateProfileRequest;
import com.sikich.pps.identity.user.dto.UserProfileResponse;
import com.sikich.pps.shared.security.CurrentUser;

@RestController
@RequestMapping("/api/v1/profile")
public class UserProfileController {

	private final UserProfileService userProfileService;
	private final CurrentUser currentUser;

	public UserProfileController(UserProfileService userProfileService, CurrentUser currentUser) {
		this.userProfileService = userProfileService;
		this.currentUser = currentUser;
	}

	@GetMapping
	public UserProfileResponse getProfile() {
		return userProfileService.getProfile(currentUser.id());
	}

	@PatchMapping
	public UserProfileResponse updateProfile(@Valid @RequestBody UpdateProfileRequest request) {
		return userProfileService.updateProfile(currentUser.id(), request);
	}
}
