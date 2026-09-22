package com.sikich.pps.planning.ai;

import static org.junit.jupiter.api.Assertions.assertEquals;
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
import com.sikich.pps.tracking.habit.FrequencyType;
import com.sikich.pps.tracking.habit.Habit;
import com.sikich.pps.tracking.habit.HabitRepository;
import com.sikich.pps.tracking.habit.HabitRevisionRepository;
import com.sikich.pps.tracking.habit.MeasurementType;
import com.sikich.pps.tracking.habit.RevisionSource;
import com.sikich.pps.tracking.habit.TargetUnit;

import tools.jackson.databind.ObjectMapper;

@AutoConfigureMockMvc
@Transactional
@Import(ChangeProposalApiTest.FakeProviderConfig.class)
class ChangeProposalApiTest extends AbstractIntegrationTest {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private HabitRepository habitRepository;

	@Autowired
	private HabitRevisionRepository habitRevisionRepository;

	@Autowired
	private JwtTokenService jwtTokenService;

	@Autowired
	private ObjectMapper objectMapper;

	private User user1;
	private User user2;
	private String token1;
	private String token2;
	private Habit habit;

	@BeforeEach
	void setupData() {
		user1 = createUser();
		user2 = createUser();
		token1 = jwtTokenService.createAccessToken(user1);
		token2 = jwtTokenService.createAccessToken(user2);
		habit = habitRepository.save(new Habit(
				UUID.randomUUID(), user1.getId(), null, "Study Java", null,
				MeasurementType.TIME, FrequencyType.DAILY, null,
				60, 20, TargetUnit.MINUTES, null, null, null));
	}

	@Test
	void unauthenticatedRequestIsRejected() throws Exception {
		FakeProviderConfig.cannedResponse = "{\"changes\":{}}";

		mockMvc.perform(post("/api/v1/ai/change-proposals")
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"targetEntity\":\"HABIT\",\"entityId\":\"%s\",\"text\":\"more\"}"
								.formatted(habit.getId())))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void proposeChangeReturnsDiffWithoutMutation() throws Exception {
		FakeProviderConfig.cannedResponse = "{\"changes\":{\"normalTarget\":90}}";

		String body = mockMvc.perform(post("/api/v1/ai/change-proposals")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"targetEntity\":\"HABIT\",\"entityId\":\"%s\",\"text\":\"Make Java 90 minutes\"}"
								.formatted(habit.getId())))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("PENDING"))
				.andExpect(jsonPath("$.beforeSnapshot.normalTarget").value(60))
				.andExpect(jsonPath("$.afterSnapshot.normalTarget").value(90))
				.andExpect(jsonPath("$.validationResult.valid").value(true))
				.andReturn()
				.getResponse()
				.getContentAsString();
		UUID proposalId = UUID.fromString(objectMapper.readTree(body).get("id").asString());

		Habit unchanged = habitRepository.findById(habit.getId()).orElseThrow();
		assertEquals(Integer.valueOf(60), unchanged.getNormalTarget());
		assertEquals(0, habitRevisionRepository.findAllByHabitIdOrderByVersionAsc(habit.getId()).size());

		mockMvc.perform(post("/api/v1/ai/change-proposals/" + proposalId + "/reject")
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("REJECTED"));

		assertEquals(Integer.valueOf(60),
				habitRepository.findById(habit.getId()).orElseThrow().getNormalTarget());
	}

	@Test
	void confirmAppliesChangeWithAiSource() throws Exception {
		FakeProviderConfig.cannedResponse = "{\"changes\":{\"normalTarget\":90}}";

		String body = mockMvc.perform(post("/api/v1/ai/change-proposals")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"targetEntity\":\"HABIT\",\"entityId\":\"%s\",\"text\":\"Make Java 90 minutes\"}"
								.formatted(habit.getId())))
				.andExpect(status().isOk())
				.andReturn()
				.getResponse()
				.getContentAsString();
		UUID proposalId = UUID.fromString(objectMapper.readTree(body).get("id").asText());

		mockMvc.perform(post("/api/v1/ai/change-proposals/" + proposalId + "/confirm")
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("CONFIRMED"));

		assertEquals(Integer.valueOf(90),
				habitRepository.findById(habit.getId()).orElseThrow().getNormalTarget());

		var revisions = habitRevisionRepository.findAllByHabitIdOrderByVersionAsc(habit.getId());
		assertEquals(1, revisions.size());
		assertEquals(RevisionSource.AI_PROPOSAL_CONFIRMED, revisions.get(0).getSource());
	}

	@Test
	void confirmInvalidProposalIsRejected() throws Exception {
		FakeProviderConfig.cannedResponse = "{\"changes\":{\"nonsense\":1}}";

		String body = mockMvc.perform(post("/api/v1/ai/change-proposals")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"targetEntity\":\"HABIT\",\"entityId\":\"%s\",\"text\":\"do stuff\"}"
								.formatted(habit.getId())))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.validationResult.valid").value(false))
				.andReturn()
				.getResponse()
				.getContentAsString();
		UUID proposalId = UUID.fromString(objectMapper.readTree(body).get("id").asText());

		mockMvc.perform(post("/api/v1/ai/change-proposals/" + proposalId + "/confirm")
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isUnprocessableEntity())
				.andExpect(jsonPath("$.code").value("invalid_proposal"));

		assertEquals(Integer.valueOf(60),
				habitRepository.findById(habit.getId()).orElseThrow().getNormalTarget());
	}

	@Test
	void doubleConfirmIsRejected() throws Exception {
		FakeProviderConfig.cannedResponse = "{\"changes\":{\"normalTarget\":90}}";

		String body = mockMvc.perform(post("/api/v1/ai/change-proposals")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"targetEntity\":\"HABIT\",\"entityId\":\"%s\",\"text\":\"more\"}"
								.formatted(habit.getId())))
				.andExpect(status().isOk())
				.andReturn()
				.getResponse()
				.getContentAsString();
		UUID proposalId = UUID.fromString(objectMapper.readTree(body).get("id").asText());

		mockMvc.perform(post("/api/v1/ai/change-proposals/" + proposalId + "/confirm")
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isOk());

		mockMvc.perform(post("/api/v1/ai/change-proposals/" + proposalId + "/confirm")
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.code").value("proposal_not_pending"));
	}

	@Test
	void foreignHabitIsRejected() throws Exception {
		FakeProviderConfig.cannedResponse = "{\"changes\":{\"normalTarget\":90}}";

		mockMvc.perform(post("/api/v1/ai/change-proposals")
						.header("Authorization", "Bearer " + token2)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"targetEntity\":\"HABIT\",\"entityId\":\"%s\",\"text\":\"more\"}"
								.formatted(habit.getId())))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.code").value("habit_not_found"));
	}

	@Test
	void unsupportedTargetIsRejected() throws Exception {
		FakeProviderConfig.cannedResponse = "{\"changes\":{}}";

		mockMvc.perform(post("/api/v1/ai/change-proposals")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"targetEntity\":\"GOAL\",\"entityId\":\"%s\",\"text\":\"more\"}"
								.formatted(UUID.randomUUID())))
				.andExpect(status().isUnprocessableEntity())
				.andExpect(jsonPath("$.code").value("invalid_proposal"));
	}

	@TestConfiguration
	static class FakeProviderConfig {

		static volatile String cannedResponse = "{\"changes\":{}}";

		@Bean
		@Primary
		PlanningModelProvider fakePlanningModelProvider() {
			return (systemPrompt, userInput) -> cannedResponse;
		}
	}

	private User createUser() {
		return userRepository.save(new User(
				UUID.randomUUID(),
				"change-" + UUID.randomUUID() + "@example.com",
				"hash",
				"Europe/Prague",
				"ru"));
	}
}
