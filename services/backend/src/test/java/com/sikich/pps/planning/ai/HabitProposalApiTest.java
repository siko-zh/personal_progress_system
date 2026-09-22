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
import com.sikich.pps.planning.area.Area;
import com.sikich.pps.planning.area.AreaRepository;
import com.sikich.pps.planning.goal.Goal;
import com.sikich.pps.planning.goal.GoalPriority;
import com.sikich.pps.planning.goal.GoalRepository;
import com.sikich.pps.shared.security.JwtTokenService;
import com.sikich.pps.support.AbstractIntegrationTest;

@AutoConfigureMockMvc
@Transactional
@Import(HabitProposalApiTest.FakeProviderConfig.class)
class HabitProposalApiTest extends AbstractIntegrationTest {

	static final String VALID_RESPONSE = """
			{
			  "intent": {
			    "title": "Учить Spring Boot",
			    "measurementType": "TIME",
			    "normalTarget": 60,
			    "minimumTarget": null,
			    "frequency": {"type": "TIMES_PER_WEEK", "value": 4}
			  },
			  "availability": {"available": [], "preferred": [], "avoid": [], "fixed": []},
			  "constraints": ["avoid evening workout period"],
			  "suggestedArea": "Spring Boot"
			}
			""";

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private GoalRepository goalRepository;

	@Autowired
	private AreaRepository areaRepository;

	@Autowired
	private JwtTokenService jwtTokenService;

	private User user;
	private String token;
	private Area area;

	@BeforeEach
	void setupData() {
		user = userRepository.save(new User(
				UUID.randomUUID(),
				"proposal-" + UUID.randomUUID() + "@example.com",
				"hash",
				"Europe/Prague",
				"ru"));
		token = jwtTokenService.createAccessToken(user);

		Goal goal = goalRepository.save(new Goal(
				UUID.randomUUID(), user.getId(), "Java Backend", null, GoalPriority.HIGH, null, null));
		area = areaRepository.save(new Area(UUID.randomUUID(), goal.getId(), "Spring Boot", null, 1));
	}

	@Test
	void unauthenticatedRequestIsRejected() throws Exception {
		FakeProviderConfig.cannedResponse = VALID_RESPONSE;

		mockMvc.perform(post("/api/v1/ai/habit-proposals")
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"text\":\"study\"}"))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void proposeHabitParsesIntentAndMatchesArea() throws Exception {
		FakeProviderConfig.cannedResponse = VALID_RESPONSE;

		mockMvc.perform(post("/api/v1/ai/habit-proposals")
						.header("Authorization", "Bearer " + token)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"text\":\"Хочу учить Spring Boot по часу 4 раза в неделю\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.title").value("Учить Spring Boot"))
				.andExpect(jsonPath("$.measurementType").value("TIME"))
				.andExpect(jsonPath("$.frequencyType").value("TIMES_PER_WEEK"))
				.andExpect(jsonPath("$.frequencyValue").value(4))
				.andExpect(jsonPath("$.normalTarget").value(60))
				.andExpect(jsonPath("$.targetUnit").value("MINUTES"))
				.andExpect(jsonPath("$.areaId").value(area.getId().toString()))
				.andExpect(jsonPath("$.areaTitle").value("Spring Boot"));
	}

	@Test
	void unmatchedAreaProducesWarning() throws Exception {
		FakeProviderConfig.cannedResponse = """
				{
				  "intent": {
				    "title": "Meditate",
				    "measurementType": "TIME",
				    "normalTarget": 10,
				    "minimumTarget": null,
				    "frequency": {"type": "DAILY"}
				  },
				  "availability": {"available": [], "preferred": [], "avoid": [], "fixed": []},
				  "constraints": [],
				  "suggestedArea": "Mindfulness"
				}
				""";

		mockMvc.perform(post("/api/v1/ai/habit-proposals")
						.header("Authorization", "Bearer " + token)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"text\":\"meditate daily\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.areaId", org.hamcrest.Matchers.nullValue()))
				.andExpect(jsonPath("$.suggestedAreaTitle").value("Mindfulness"))
				.andExpect(jsonPath("$.warnings.length()").value(1));
	}

	@Test
	void invalidModelJsonIsRejected() throws Exception {
		FakeProviderConfig.cannedResponse = "definitely not json {{{";

		mockMvc.perform(post("/api/v1/ai/habit-proposals")
						.header("Authorization", "Bearer " + token)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"text\":\"study\"}"))
				.andExpect(status().isUnprocessableEntity())
				.andExpect(jsonPath("$.code").value("invalid_proposal"));
	}

	@Test
	void unknownEnumIsRejected() throws Exception {
		FakeProviderConfig.cannedResponse = """
				{
				  "intent": {
				    "title": "Study",
				    "measurementType": "VIBES",
				    "normalTarget": 60,
				    "minimumTarget": null,
				    "frequency": {"type": "DAILY"}
				  },
				  "availability": {"available": [], "preferred": [], "avoid": [], "fixed": []},
				  "constraints": [],
				  "suggestedArea": null
				}
				""";

		mockMvc.perform(post("/api/v1/ai/habit-proposals")
						.header("Authorization", "Bearer " + token)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"text\":\"study\"}"))
				.andExpect(status().isUnprocessableEntity());
	}

	@Test
	void nullIntentIsRejected() throws Exception {
		FakeProviderConfig.cannedResponse = """
				{
				  "intent": null,
				  "availability": {"available": [], "preferred": [], "avoid": [], "fixed": []},
				  "constraints": [],
				  "suggestedArea": null
				}
				""";

		mockMvc.perform(post("/api/v1/ai/habit-proposals")
						.header("Authorization", "Bearer " + token)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"text\":\"hello there\"}"))
				.andExpect(status().isUnprocessableEntity());
	}

	@Test
	void minimumExceedingNormalIsRejected() throws Exception {
		FakeProviderConfig.cannedResponse = """
				{
				  "intent": {
				    "title": "Study",
				    "measurementType": "TIME",
				    "normalTarget": 20,
				    "minimumTarget": 60,
				    "frequency": {"type": "DAILY"}
				  },
				  "availability": {"available": [], "preferred": [], "avoid": [], "fixed": []},
				  "constraints": [],
				  "suggestedArea": null
				}
				""";

		mockMvc.perform(post("/api/v1/ai/habit-proposals")
						.header("Authorization", "Bearer " + token)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"text\":\"study\"}"))
				.andExpect(status().isUnprocessableEntity());
	}

	@Test
	void missingFrequencyIsRejected() throws Exception {
		FakeProviderConfig.cannedResponse = """
				{
				  "intent": {
				    "title": "Study",
				    "measurementType": "TIME",
				    "normalTarget": 20,
				    "minimumTarget": null
				  },
				  "availability": {"available": [], "preferred": [], "avoid": [], "fixed": []},
				  "constraints": [],
				  "suggestedArea": null
				}
				""";

		mockMvc.perform(post("/api/v1/ai/habit-proposals")
						.header("Authorization", "Bearer " + token)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"text\":\"study\"}"))
				.andExpect(status().isUnprocessableEntity());
	}

	@TestConfiguration
	static class FakeProviderConfig {

		static volatile String cannedResponse = VALID_RESPONSE;

		@Bean
		@Primary
		PlanningModelProvider fakePlanningModelProvider() {
			return (systemPrompt, userInput) -> cannedResponse;
		}
	}
}
