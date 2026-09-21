package com.sikich.pps.planning.availability;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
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

import com.sikich.pps.identity.user.User;
import com.sikich.pps.identity.user.UserRepository;
import com.sikich.pps.shared.security.JwtTokenService;
import com.sikich.pps.support.AbstractIntegrationTest;

import tools.jackson.databind.ObjectMapper;

@AutoConfigureMockMvc
@Transactional
class AvailabilityApiTest extends AbstractIntegrationTest {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private JwtTokenService jwtTokenService;

	@Autowired
	private ObjectMapper objectMapper;

	private User user1;
	private User user2;
	private String token1;
	private String token2;

	@BeforeEach
	void setupData() {
		user1 = createUser();
		user2 = createUser();
		token1 = jwtTokenService.createAccessToken(user1);
		token2 = jwtTokenService.createAccessToken(user2);
	}

	@Test
	void unauthenticatedRequestsAreRejected() throws Exception {
		mockMvc.perform(get("/api/v1/availability/rules"))
				.andExpect(status().isUnauthorized());
		mockMvc.perform(get("/api/v1/availability/commitments"))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void createRuleSuccessfully() throws Exception {
		String payload = """
				{"dayOfWeek":1,"startTime":"13:00","endTime":"16:00",
				 "kind":"AVAILABLE","source":"MANUAL"}
				""";

		mockMvc.perform(post("/api/v1/availability/rules")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content(payload))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.id").isNotEmpty())
				.andExpect(jsonPath("$.userId").value(user1.getId().toString()))
				.andExpect(jsonPath("$.dayOfWeek").value(1))
				.andExpect(jsonPath("$.kind").value("AVAILABLE"))
				.andExpect(jsonPath("$.source").value("MANUAL"))
				.andExpect(jsonPath("$.active").value(true));
	}

	@Test
	void derivedRuleIsCreatedInactive() throws Exception {
		String payload = """
				{"dayOfWeek":2,"startTime":"14:00","endTime":"17:00",
				 "kind":"PREFERRED","source":"DERIVED_FROM_BEHAVIOR"}
				""";

		String body = mockMvc.perform(post("/api/v1/availability/rules")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content(payload))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.active").value(false))
				.andReturn()
				.getResponse()
				.getContentAsString();
		UUID ruleId = UUID.fromString(objectMapper.readTree(body).get("id").asText());

		mockMvc.perform(patch("/api/v1/availability/rules/" + ruleId)
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"active\":true}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.active").value(true));
	}

	@Test
	void overlappingRulesOfDifferentKindsAreAllowed() throws Exception {
		createRule(token1, 1, "13:00", "16:00", "AVAILABLE");

		mockMvc.perform(post("/api/v1/availability/rules")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"dayOfWeek\":1,\"startTime\":\"14:00\","
								+ "\"endTime\":\"15:00\",\"kind\":\"PREFERRED\"}"))
				.andExpect(status().isCreated());
	}

	@Test
	void createRuleRejectsBadInput() throws Exception {
		mockMvc.perform(post("/api/v1/availability/rules")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"dayOfWeek\":1,\"startTime\":\"16:00\","
								+ "\"endTime\":\"13:00\",\"kind\":\"AVAILABLE\"}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("invalid_availability"));

		mockMvc.perform(post("/api/v1/availability/rules")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"dayOfWeek\":0,\"startTime\":\"10:00\","
								+ "\"endTime\":\"12:00\",\"kind\":\"AVAILABLE\"}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("validation_failed"));
	}

	@Test
	void getOwnRuleAndRejectForeignOne() throws Exception {
		UUID ruleId = createRule(token1, 3, "09:00", "12:00", "AVOID");

		mockMvc.perform(get("/api/v1/availability/rules/" + ruleId)
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isOk());

		mockMvc.perform(get("/api/v1/availability/rules/" + ruleId)
						.header("Authorization", "Bearer " + token2))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.code").value("availability_not_found"));
	}

	@Test
	void listRulesSupportsFilters() throws Exception {
		createRule(token1, 1, "13:00", "16:00", "AVAILABLE");
		createRule(token1, 2, "10:00", "12:00", "AVOID");

		mockMvc.perform(get("/api/v1/availability/rules")
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(2));

		mockMvc.perform(get("/api/v1/availability/rules?dayOfWeek=2")
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(1));
	}

	@Test
	void updateAndDeleteRule() throws Exception {
		UUID ruleId = createRule(token1, 1, "13:00", "16:00", "AVAILABLE");

		mockMvc.perform(patch("/api/v1/availability/rules/" + ruleId)
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"startTime\":\"14:00\",\"kind\":\"PREFERRED\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.startTime").value("14:00:00"))
				.andExpect(jsonPath("$.kind").value("PREFERRED"));

		mockMvc.perform(delete("/api/v1/availability/rules/" + ruleId)
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isNoContent());

		mockMvc.perform(get("/api/v1/availability/rules/" + ruleId)
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isNotFound());
	}

	@Test
	void createOneOffAndRecurringCommitments() throws Exception {
		mockMvc.perform(post("/api/v1/availability/commitments")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"title\":\"Dentist\",\"date\":\"2026-09-25\","
								+ "\"startTime\":\"10:00\",\"endTime\":\"11:00\"}"))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.recurring").value(false));

		mockMvc.perform(post("/api/v1/availability/commitments")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"title\":\"Lectures\",\"dayOfWeek\":2,"
								+ "\"startTime\":\"09:00\",\"endTime\":\"13:00\"}"))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.recurring").value(true));

		mockMvc.perform(get("/api/v1/availability/commitments")
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(2));
	}

	@Test
	void commitmentRequiresExactlyOneOfDateOrDay() throws Exception {
		mockMvc.perform(post("/api/v1/availability/commitments")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"title\":\"Bad\",\"date\":\"2026-09-25\",\"dayOfWeek\":2,"
								+ "\"startTime\":\"10:00\",\"endTime\":\"11:00\"}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("invalid_availability"));

		mockMvc.perform(post("/api/v1/availability/commitments")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"title\":\"Bad\",\"startTime\":\"10:00\",\"endTime\":\"11:00\"}"))
				.andExpect(status().isBadRequest());
	}

	@Test
	void commitmentAccessIsOwnershipChecked() throws Exception {
		String body = mockMvc.perform(post("/api/v1/availability/commitments")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"title\":\"Mine\",\"date\":\"2026-09-25\","
								+ "\"startTime\":\"10:00\",\"endTime\":\"11:00\"}"))
				.andExpect(status().isCreated())
				.andReturn()
				.getResponse()
				.getContentAsString();
		UUID commitmentId = UUID.fromString(objectMapper.readTree(body).get("id").asText());

		mockMvc.perform(get("/api/v1/availability/commitments/" + commitmentId)
						.header("Authorization", "Bearer " + token2))
				.andExpect(status().isNotFound());

		mockMvc.perform(delete("/api/v1/availability/commitments/" + commitmentId)
						.header("Authorization", "Bearer " + token2))
				.andExpect(status().isNotFound());

		mockMvc.perform(delete("/api/v1/availability/commitments/" + commitmentId)
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isNoContent());
	}

	@Test
	void commitmentCanSwitchBetweenRecurringAndOneOff() throws Exception {
		String body = mockMvc.perform(post("/api/v1/availability/commitments")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"title\":\"Lectures\",\"dayOfWeek\":2,"
								+ "\"startTime\":\"09:00\",\"endTime\":\"13:00\"}"))
				.andExpect(status().isCreated())
				.andReturn()
				.getResponse()
				.getContentAsString();
		UUID commitmentId = UUID.fromString(objectMapper.readTree(body).get("id").asText());

		mockMvc.perform(patch("/api/v1/availability/commitments/" + commitmentId)
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"date\":\"2026-09-30\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.recurring").value(false))
				.andExpect(jsonPath("$.date").value("2026-09-30"));
	}

	private UUID createRule(String token, int day, String start, String end, String kind) throws Exception {
		String body = mockMvc.perform(post("/api/v1/availability/rules")
						.header("Authorization", "Bearer " + token)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"dayOfWeek\":%d,\"startTime\":\"%s\",\"endTime\":\"%s\",\"kind\":\"%s\"}"
								.formatted(day, start, end, kind)))
				.andExpect(status().isCreated())
				.andReturn()
				.getResponse()
				.getContentAsString();
		return UUID.fromString(objectMapper.readTree(body).get("id").asText());
	}

	private User createUser() {
		return userRepository.save(new User(
				UUID.randomUUID(),
				"availability-" + UUID.randomUUID() + "@example.com",
				"hash",
				"Europe/Prague",
				"ru"));
	}
}
