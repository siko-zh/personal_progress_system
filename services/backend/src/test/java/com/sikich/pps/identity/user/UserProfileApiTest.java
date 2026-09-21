package com.sikich.pps.identity.user;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.shared.security.JwtTokenService;
import com.sikich.pps.support.AbstractIntegrationTest;

@AutoConfigureMockMvc
@Transactional
class UserProfileApiTest extends AbstractIntegrationTest {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private UserProfileRepository userProfileRepository;

	@Autowired
	private JwtTokenService jwtTokenService;

	private User user;
	private String token;

	@BeforeEach
	void setupData() {
		user = userRepository.save(new User(
				UUID.randomUUID(),
				"profile-" + UUID.randomUUID() + "@example.com",
				"hash",
				"Europe/Prague",
				"ru"));
		token = jwtTokenService.createAccessToken(user);
	}

	@Test
	void unauthenticatedRequestIsRejected() throws Exception {
		mockMvc.perform(get("/api/v1/profile"))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void getProfileAutoCreatesEmptyProfile() throws Exception {
		mockMvc.perform(get("/api/v1/profile")
						.header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.userId").value(user.getId().toString()))
				.andExpect(jsonPath("$.displayName", org.hamcrest.Matchers.nullValue()))
				.andExpect(jsonPath("$.planningMode", org.hamcrest.Matchers.nullValue()));

		assertEquals(1, userProfileRepository.findByUserId(user.getId()).stream().count());
	}

	@Test
	void updateProfilePartially() throws Exception {
		mockMvc.perform(patch("/api/v1/profile")
						.header("Authorization", "Bearer " + token)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"displayName\":\"Serik\",\"planningMode\":\"ASSISTED\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.displayName").value("Serik"))
				.andExpect(jsonPath("$.planningMode").value("ASSISTED"));

		mockMvc.perform(patch("/api/v1/profile")
						.header("Authorization", "Bearer " + token)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"preferredFeedbackStyle\":\"DIRECT\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.displayName").value("Serik"))
				.andExpect(jsonPath("$.preferredFeedbackStyle").value("DIRECT"));
	}

	@Test
	void updateProfileWithJsonPreferences() throws Exception {
		mockMvc.perform(patch("/api/v1/profile")
						.header("Authorization", "Bearer " + token)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"defaultSessionLengths\":\"{\\\"deep\\\":90,\\\"light\\\":30}\","
								+ "\"defaultMinimumEffort\":\"{\\\"java\\\":20}\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.defaultSessionLengths").exists());

		UserProfile profile = userProfileRepository.findByUserId(user.getId()).orElseThrow();
		assertEquals("{\"deep\":90,\"light\":30}", profile.getDefaultSessionLengths());
	}

	@Test
	void updateProfileRejectsInvalidJson() throws Exception {
		mockMvc.perform(patch("/api/v1/profile")
						.header("Authorization", "Bearer " + token)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"defaultSessionLengths\":\"{oops\"}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("invalid_profile"));
	}

	@Test
	void displayNameBlankClearsValue() throws Exception {
		mockMvc.perform(patch("/api/v1/profile")
						.header("Authorization", "Bearer " + token)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"displayName\":\"Serik\"}"))
				.andExpect(status().isOk());

		mockMvc.perform(patch("/api/v1/profile")
						.header("Authorization", "Bearer " + token)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"displayName\":\"   \"}"))
				.andExpect(status().isOk());

		assertNull(userProfileRepository.findByUserId(user.getId()).orElseThrow().getDisplayName());
	}
}
