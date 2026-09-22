package com.sikich.pps.planning.ai;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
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
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.identity.user.User;
import com.sikich.pps.identity.user.UserRepository;
import com.sikich.pps.integrations.ai.PlanningModelProvider;
import com.sikich.pps.shared.security.JwtTokenService;
import com.sikich.pps.support.AbstractIntegrationTest;

@AutoConfigureMockMvc
@Transactional
@Import(AvailabilityParseApiTest.FakeProviderConfig.class)
class AvailabilityParseApiTest extends AbstractIntegrationTest {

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
				"availability-parse-" + UUID.randomUUID() + "@example.com",
				"hash",
				"Europe/Moscow",
				"ru"));
		token = jwtTokenService.createAccessToken(user);
	}

	@Test
	void unauthenticatedRequestIsRejected() throws Exception {
		FakeProviderConfig.cannedResponse = "{}";

		mockMvc.perform(post("/api/v1/ai/availability-parse")
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"text\":\"free monday\"}"))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void parseRussianAvailability() throws Exception {
		FakeProviderConfig.cannedResponse = """
				{
				  "available": [{"dayOfWeek": 2, "startTime": "14:00", "endTime": "19:00"}],
				  "preferred": [],
				  "avoid": [],
				  "fixed": [{"dayOfWeek": 2, "startTime": "19:00", "endTime": "21:00", "title": "Тренировка"}],
				  "constraints": []
				}
				""";

		mockMvc.perform(post("/api/v1/ai/availability-parse")
						.header("Authorization", "Bearer " + token)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"text\":\"Во вторник после 14 свободен, но после 19 тренировка\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.available.length()").value(1))
				.andExpect(jsonPath("$.available[0].dayOfWeek").value(2))
				.andExpect(jsonPath("$.available[0].startTime").value("14:00"))
				.andExpect(jsonPath("$.available[0].endTime").value("19:00"))
				.andExpect(jsonPath("$.fixed.length()").value(1))
				.andExpect(jsonPath("$.fixed[0].title").value("Тренировка"));
	}

	@Test
	void energyRemarksGoToConstraints() throws Exception {
		FakeProviderConfig.cannedResponse = """
				{
				  "available": [{"dayOfWeek": 3, "startTime": "15:00", "endTime": "17:00"}],
				  "preferred": [],
				  "avoid": [],
				  "fixed": [],
				  "constraints": ["пользователь будет уставший", "сложную Java лучше не ставить"]
				}
				""";

		mockMvc.perform(post("/api/v1/ai/availability-parse")
						.header("Authorization", "Bearer " + token)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"text\":\"Завтра после трех есть два часа, но буду уставший\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.available.length()").value(1))
				.andExpect(jsonPath("$.constraints.length()").value(2));
	}

	@Test
	void invalidDayIsRejected() throws Exception {
		FakeProviderConfig.cannedResponse = """
				{
				  "available": [{"dayOfWeek": 9, "startTime": "14:00", "endTime": "19:00"}],
				  "preferred": [],
				  "avoid": [],
				  "fixed": [],
				  "constraints": []
				}
				""";

		mockMvc.perform(post("/api/v1/ai/availability-parse")
						.header("Authorization", "Bearer " + token)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"text\":\"someday free\"}"))
				.andExpect(status().isUnprocessableEntity())
				.andExpect(jsonPath("$.code").value("invalid_proposal"));
	}

	@Test
	void invalidTimeIsRejected() throws Exception {
		FakeProviderConfig.cannedResponse = """
				{
				  "available": [{"dayOfWeek": 2, "startTime": "two pm", "endTime": "19:00"}],
				  "preferred": [],
				  "avoid": [],
				  "fixed": [],
				  "constraints": []
				}
				""";

		mockMvc.perform(post("/api/v1/ai/availability-parse")
						.header("Authorization", "Bearer " + token)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"text\":\"tuesday\"}"))
				.andExpect(status().isUnprocessableEntity());
	}

	@Test
	void invertedWindowIsRejected() throws Exception {
		FakeProviderConfig.cannedResponse = """
				{
				  "available": [{"dayOfWeek": 2, "startTime": "19:00", "endTime": "14:00"}],
				  "preferred": [],
				  "avoid": [],
				  "fixed": [],
				  "constraints": []
				}
				""";

		mockMvc.perform(post("/api/v1/ai/availability-parse")
						.header("Authorization", "Bearer " + token)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"text\":\"tuesday\"}"))
				.andExpect(status().isUnprocessableEntity());
	}

	@Test
	void missingCategoriesDefaultToEmpty() throws Exception {
		FakeProviderConfig.cannedResponse = """
				{
				  "available": [{"dayOfWeek": 6, "startTime": "10:00", "endTime": "14:00"}]
				}
				""";

		mockMvc.perform(post("/api/v1/ai/availability-parse")
						.header("Authorization", "Bearer " + token)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"text\":\"saturday morning\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.available.length()").value(1))
				.andExpect(jsonPath("$.preferred.length()").value(0))
				.andExpect(jsonPath("$.constraints.length()").value(0));
	}

	@Test
	void nonJsonIsRejected() throws Exception {
		FakeProviderConfig.cannedResponse = "nope";

		mockMvc.perform(post("/api/v1/ai/availability-parse")
						.header("Authorization", "Bearer " + token)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"text\":\"hello\"}"))
				.andExpect(status().isUnprocessableEntity());
	}

	@TestConfiguration
	static class FakeProviderConfig {

		static volatile String cannedResponse = "{}";

		@Bean
		@Primary
		PlanningModelProvider fakePlanningModelProvider() {
			return (systemPrompt, userInput) -> cannedResponse;
		}
	}
}
