package com.sikich.pps.planning.ai;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.identity.user.User;
import com.sikich.pps.identity.user.UserRepository;
import com.sikich.pps.integrations.ai.PlanningModelProvider;
import com.sikich.pps.shared.security.JwtTokenService;
import com.sikich.pps.support.AbstractIntegrationTest;

@AutoConfigureMockMvc
@Transactional
@TestPropertySource(properties = "app.ai.rate-limit.requests-per-hour=2")
@Import(AiRateLimitTest.FakeProviderConfig.class)
class AiRateLimitTest extends AbstractIntegrationTest {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private JwtTokenService jwtTokenService;

	private String token;

	@BeforeEach
	void setupData() {
		User user = userRepository.save(new User(
				UUID.randomUUID(),
				"ai-limit-" + UUID.randomUUID() + "@example.com",
				"hash",
				"Europe/Prague",
				"ru"));
		token = jwtTokenService.createAccessToken(user);
	}

	@Test
	void returnsTooManyRequestsAboveHourlyLimit() throws Exception {
		for (int i = 0; i < 2; i++) {
			mockMvc.perform(post("/api/v1/ai/habit-proposals")
							.header("Authorization", "Bearer " + token)
							.contentType(MediaType.APPLICATION_JSON)
							.content("{\"text\":\"study\"}"))
					.andExpect(status().isOk());
		}

		mockMvc.perform(post("/api/v1/ai/habit-proposals")
						.header("Authorization", "Bearer " + token)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"text\":\"study\"}"))
				.andExpect(status().isTooManyRequests())
				.andExpect(header().exists("Retry-After"))
				.andExpect(jsonPath("$.code").value("rate_limited"));
	}

	@TestConfiguration
	static class FakeProviderConfig {

		@Bean
		@Primary
		PlanningModelProvider fakePlanningModelProvider() {
			return (systemPrompt, userInput) -> HabitProposalApiTest.VALID_RESPONSE;
		}
	}
}
