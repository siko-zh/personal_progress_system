package com.sikich.pps.identity.auth;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Base64;
import java.util.UUID;

import com.nimbusds.jose.crypto.MACVerifier;
import com.nimbusds.jwt.SignedJWT;

import com.sikich.pps.identity.user.User;
import com.sikich.pps.identity.user.UserRepository;
import com.sikich.pps.shared.security.JwtProperties;
import com.sikich.pps.support.AbstractIntegrationTest;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.RequestBuilder;
import org.springframework.transaction.annotation.Transactional;

import tools.jackson.databind.ObjectMapper;

@AutoConfigureMockMvc
@Transactional
class LoginApiTest extends AbstractIntegrationTest {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private PasswordEncoder passwordEncoder;

	@Autowired
	private JwtProperties jwtProperties;

	@Autowired
	private RefreshTokenRepository refreshTokenRepository;

	@Autowired
	private ObjectMapper objectMapper;

	private User user;

	@BeforeEach
	void createUser() {
		user = userRepository.save(new User(
				UUID.randomUUID(),
				"login-" + UUID.randomUUID() + "@example.com",
				passwordEncoder.encode("password123"),
				"Europe/Prague",
				"ru"));
	}

	@Test
	void loginReturnsAccessAndRefreshTokens() throws Exception {
		String body = mockMvc.perform(login(user.getEmail(), "password123"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.accessToken").isNotEmpty())
				.andExpect(jsonPath("$.refreshToken").isNotEmpty())
				.andExpect(jsonPath("$.tokenType").value("Bearer"))
				.andExpect(jsonPath("$.expiresInSeconds").value(900))
				.andReturn()
				.getResponse()
				.getContentAsString();

		TokenResponse tokens = objectMapper.readValue(body, TokenResponse.class);

		SignedJWT jwt = SignedJWT.parse(tokens.accessToken());
		MACVerifier verifier = new MACVerifier(Base64.getDecoder().decode(jwtProperties.getSecret()));
		assertTrue(jwt.verify(verifier));
		assertEquals(user.getId().toString(), jwt.getJWTClaimsSet().getSubject());

		String storedHash = refreshTokenRepository.findByTokenHash(RefreshTokenService.sha256Hex(tokens.refreshToken()))
				.orElseThrow()
				.getTokenHash();
		assertNotEquals(tokens.refreshToken(), storedHash);
	}

	@Test
	void loginIgnoresEmailCase() throws Exception {
		mockMvc.perform(login(user.getEmail().toUpperCase(), "password123"))
				.andExpect(status().isOk());
	}

	@Test
	void loginRejectsWrongPassword() throws Exception {
		mockMvc.perform(login(user.getEmail(), "wrong-password"))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.code").value("invalid_credentials"));
	}

	@Test
	void loginRejectsUnknownEmailWithSameError() throws Exception {
		mockMvc.perform(login("nobody-" + UUID.randomUUID() + "@example.com", "password123"))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.code").value("invalid_credentials"))
				.andExpect(jsonPath("$.message").value("Invalid email or password"));
	}

	private RequestBuilder login(String email, String password) {
		String payload = """
				{"email":"%s","password":"%s"}
				""".formatted(email, password);
		return post("/api/v1/auth/login")
				.contentType(MediaType.APPLICATION_JSON)
				.content(payload);
	}
}
