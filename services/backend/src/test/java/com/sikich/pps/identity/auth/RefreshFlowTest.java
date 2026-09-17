package com.sikich.pps.identity.auth;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Instant;
import java.util.UUID;

import com.sikich.pps.identity.user.User;
import com.sikich.pps.identity.user.UserRepository;
import com.sikich.pps.support.AbstractIntegrationTest;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.RequestBuilder;

import tools.jackson.databind.ObjectMapper;

@AutoConfigureMockMvc
class RefreshFlowTest extends AbstractIntegrationTest {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private ObjectMapper objectMapper;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private RefreshTokenRepository refreshTokenRepository;

	@Autowired
	private PasswordEncoder passwordEncoder;

	@Test
	void refreshRotatesTokensAndRevokesOldOne() throws Exception {
		TokenResponse tokens = loginNewUser();

		TokenResponse rotated = refresh(tokens.refreshToken());

		assertNotEquals(tokens.refreshToken(), rotated.refreshToken());
		assertNotNull(rotated.accessToken());
		assertNotNull(findToken(tokens.refreshToken()).getRevokedAt());
		assertNull(findToken(rotated.refreshToken()).getRevokedAt());
	}

	@Test
	void reuseOfRevokedTokenRevokesAllUserTokens() throws Exception {
		TokenResponse tokens = loginNewUser();
		TokenResponse rotated = refresh(tokens.refreshToken());

		mockMvc.perform(refreshRequest(tokens.refreshToken()))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.code").value("invalid_refresh_token"));

		assertNotNull(findToken(rotated.refreshToken()).getRevokedAt());
	}

	@Test
	void refreshRejectsExpiredToken() throws Exception {
		User user = createUser();
		String rawToken = "expired-" + UUID.randomUUID();
		refreshTokenRepository.save(new RefreshToken(
				UUID.randomUUID(),
				user.getId(),
				RefreshTokenService.sha256Hex(rawToken),
				Instant.now().minusSeconds(60)));

		mockMvc.perform(refreshRequest(rawToken))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.code").value("invalid_refresh_token"));
	}

	@Test
	void refreshRejectsUnknownToken() throws Exception {
		mockMvc.perform(refreshRequest("unknown-" + UUID.randomUUID()))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void logoutRevokesToken() throws Exception {
		TokenResponse tokens = loginNewUser();

		mockMvc.perform(post("/api/v1/auth/logout")
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"refreshToken\":\"%s\"}".formatted(tokens.refreshToken())))
				.andExpect(status().isNoContent());

		assertNotNull(findToken(tokens.refreshToken()).getRevokedAt());

		mockMvc.perform(refreshRequest(tokens.refreshToken()))
				.andExpect(status().isUnauthorized());
	}

	private TokenResponse loginNewUser() throws Exception {
		User user = createUser();
		String body = mockMvc.perform(post("/api/v1/auth/login")
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"email\":\"%s\",\"password\":\"password123\"}".formatted(user.getEmail())))
				.andExpect(status().isOk())
				.andReturn()
				.getResponse()
				.getContentAsString();
		return objectMapper.readValue(body, TokenResponse.class);
	}

	private User createUser() {
		return userRepository.save(new User(
				UUID.randomUUID(),
				"refresh-" + UUID.randomUUID() + "@example.com",
				passwordEncoder.encode("password123"),
				"Europe/Prague",
				"ru"));
	}

	private TokenResponse refresh(String refreshToken) throws Exception {
		String body = mockMvc.perform(refreshRequest(refreshToken))
				.andExpect(status().isOk())
				.andReturn()
				.getResponse()
				.getContentAsString();
		return objectMapper.readValue(body, TokenResponse.class);
	}

	private RequestBuilder refreshRequest(String refreshToken) {
		return post("/api/v1/auth/refresh")
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"refreshToken\":\"%s\"}".formatted(refreshToken));
	}

	private RefreshToken findToken(String rawToken) {
		return refreshTokenRepository.findByTokenHash(RefreshTokenService.sha256Hex(rawToken)).orElseThrow();
	}
}
