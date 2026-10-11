package com.sikich.pps.shared.security;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Map;
import java.util.UUID;

import com.sikich.pps.identity.user.User;
import com.sikich.pps.support.AbstractIntegrationTest;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@AutoConfigureMockMvc
@Import(SecurityTest.TestControllerConfig.class)
class SecurityTest extends AbstractIntegrationTest {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private JwtTokenService jwtTokenService;

	private final UUID userId = UUID.randomUUID();

	@Test
	void protectedEndpointRejectsMissingToken() throws Exception {
		mockMvc.perform(get("/api/v1/test/me"))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void preflightRequestIsAllowedForWebOrigin() throws Exception {
		mockMvc.perform(options("/api/v1/auth/register")
						.header("Origin", "http://localhost:8081")
						.header("Access-Control-Request-Method", "POST"))
				.andExpect(status().isOk())
				.andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:8081"));
	}

	@Test
	void putPreflightRequestIsAllowedForWebOrigin() throws Exception {
		mockMvc.perform(options("/api/v1/habits/00000000-0000-0000-0000-000000000000/entries/2026-10-11")
						.header("Origin", "http://localhost:8081")
						.header("Access-Control-Request-Method", "PUT"))
				.andExpect(status().isOk())
				.andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:8081"))
				.andExpect(header().string("Access-Control-Allow-Methods",
						org.hamcrest.Matchers.containsString("PUT")));
	}

	@Test
	void apiResponsesCarryCorsHeader() throws Exception {
		mockMvc.perform(get("/api/v1/test/me")
						.header("Origin", "http://localhost:8081"))
				.andExpect(status().isUnauthorized())
				.andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:8081"));
	}

	@Test
	void protectedEndpointRejectsGarbageToken() throws Exception {
		mockMvc.perform(get("/api/v1/test/me").header("Authorization", "Bearer not-a-jwt"))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void protectedEndpointAcceptsValidTokenAndExposesPrincipal() throws Exception {
		User user = new User(userId, "security-test@example.com", "hash", "UTC", "en");
		String accessToken = jwtTokenService.createAccessToken(user);

		mockMvc.perform(get("/api/v1/test/me").header("Authorization", "Bearer " + accessToken))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.id").value(userId.toString()));
	}

	@TestConfiguration
	static class TestControllerConfig {

		@Bean
		TestController testController(CurrentUser currentUser) {
			return new TestController(currentUser);
		}
	}

	@RestController
	static class TestController {

		private final CurrentUser currentUser;

		TestController(CurrentUser currentUser) {
			this.currentUser = currentUser;
		}

		@GetMapping("/api/v1/test/me")
		Map<String, String> me() {
			return Map.of("id", currentUser.id().toString());
		}
	}
}
