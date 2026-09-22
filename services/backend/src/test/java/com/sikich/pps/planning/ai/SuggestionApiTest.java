package com.sikich.pps.planning.ai;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.time.ZoneId;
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
import com.sikich.pps.planning.area.Area;
import com.sikich.pps.planning.area.AreaRepository;
import com.sikich.pps.planning.availability.AvailabilityKind;
import com.sikich.pps.planning.availability.AvailabilityRule;
import com.sikich.pps.planning.availability.AvailabilityRuleRepository;
import com.sikich.pps.planning.availability.AvailabilitySource;
import com.sikich.pps.planning.goal.Goal;
import com.sikich.pps.planning.goal.GoalPriority;
import com.sikich.pps.planning.goal.GoalRepository;
import com.sikich.pps.planning.task.Task;
import com.sikich.pps.planning.task.TaskPriority;
import com.sikich.pps.planning.task.TaskRepository;
import com.sikich.pps.planning.task.TaskType;
import com.sikich.pps.shared.security.JwtTokenService;
import com.sikich.pps.support.AbstractIntegrationTest;
import com.sikich.pps.tracking.worksession.TrackingMethod;
import com.sikich.pps.tracking.worksession.WorkSession;
import com.sikich.pps.tracking.worksession.WorkSessionRepository;

import tools.jackson.databind.ObjectMapper;

@AutoConfigureMockMvc
@Transactional
class SuggestionApiTest extends AbstractIntegrationTest {

	private static final ZoneId ZONE = ZoneId.of("Europe/Prague");
	private static final LocalDate MONDAY = LocalDate.of(2026, 9, 21);
	private static final LocalDate WEDNESDAY = LocalDate.of(2026, 9, 23);

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private GoalRepository goalRepository;

	@Autowired
	private AreaRepository areaRepository;

	@Autowired
	private TaskRepository taskRepository;

	@Autowired
	private WorkSessionRepository workSessionRepository;

	@Autowired
	private AvailabilityRuleRepository ruleRepository;

	@Autowired
	private AiSuggestionRepository suggestionRepository;

	@Autowired
	private JwtTokenService jwtTokenService;

	@Autowired
	private ObjectMapper objectMapper;

	private User user1;
	private User user2;
	private String token1;
	private String token2;
	private Task task1;

	@BeforeEach
	void setupData() {
		user1 = createUser();
		user2 = createUser();
		token1 = jwtTokenService.createAccessToken(user1);
		token2 = jwtTokenService.createAccessToken(user2);

		Goal goal = goalRepository.save(new Goal(
				UUID.randomUUID(), user1.getId(), "Java Backend", null, GoalPriority.HIGH, null, null));
		Area area = areaRepository.save(new Area(UUID.randomUUID(), goal.getId(), "Java", null, 1));
		task1 = taskRepository.save(new Task(
				UUID.randomUUID(), user1.getId(), area.getId(), "Study", null,
				TaskType.DEEP_WORK, 60, null, null, null, TaskPriority.MEDIUM));
	}

	@Test
	void unauthenticatedRequestIsRejected() throws Exception {
		mockMvc.perform(get("/api/v1/ai/suggestions"))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void generatesPreferredWindowSuggestion() throws Exception {
		seedSessions(user1.getId(), task1.getId(), MONDAY, new int[]{13, 13, 13, 14, 14, 14, 15, 15});
		seedSessions(user1.getId(), task1.getId(), WEDNESDAY, new int[]{10, 10, 10, 10});

		mockMvc.perform(get("/api/v1/ai/suggestions")
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(1))
				.andExpect(jsonPath("$[0].kind").value("PREFERRED_WINDOW"))
				.andExpect(jsonPath("$[0].status").value("NEW"))
				.andExpect(jsonPath("$[0].payload.dayOfWeek").value(1))
				.andExpect(jsonPath("$[0].payload.startTime").value("13:00"))
				.andExpect(jsonPath("$[0].payload.endTime").value("16:00"))
				.andExpect(jsonPath("$[0].basis").exists());
	}

	@Test
	void secondRefreshDoesNotDuplicate() throws Exception {
		seedSessions(user1.getId(), task1.getId(), MONDAY, new int[]{13, 13, 13, 14, 14, 14, 15, 15});
		seedSessions(user1.getId(), task1.getId(), WEDNESDAY, new int[]{10, 10, 10, 10});

		mockMvc.perform(get("/api/v1/ai/suggestions")
						.header("Authorization", "Bearer " + token1))
				.andExpect(jsonPath("$.length()").value(1));

		mockMvc.perform(get("/api/v1/ai/suggestions")
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(1));
	}

	@Test
	void acceptCreatesDerivedRule() throws Exception {
		seedSessions(user1.getId(), task1.getId(), MONDAY, new int[]{13, 13, 13, 14, 14, 14, 15, 15});
		seedSessions(user1.getId(), task1.getId(), WEDNESDAY, new int[]{10, 10, 10, 10});

		String body = mockMvc.perform(get("/api/v1/ai/suggestions")
						.header("Authorization", "Bearer " + token1))
				.andReturn()
				.getResponse()
				.getContentAsString();
		UUID suggestionId = UUID.fromString(objectMapper.readTree(body).get(0).get("id").asText());

		mockMvc.perform(post("/api/v1/ai/suggestions/" + suggestionId + "/accept")
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("ACCEPTED"));

		var rules = ruleRepository.findAllByUserIdAndDayOfWeekOrderByStartTimeAsc(user1.getId(), 1);
		assertEquals(1, rules.size());
		assertEquals(AvailabilityKind.PREFERRED, rules.get(0).getKind());
		assertEquals(AvailabilitySource.DERIVED_FROM_BEHAVIOR, rules.get(0).getSource());
		assertEquals(true, rules.get(0).isActive());

		mockMvc.perform(get("/api/v1/ai/suggestions")
						.header("Authorization", "Bearer " + token1))
				.andExpect(jsonPath("$.length()").value(0));
	}

	@Test
	void rejectMarksSuggestionWithoutSideEffects() throws Exception {
		seedSessions(user1.getId(), task1.getId(), MONDAY, new int[]{13, 13, 13, 14, 14, 14, 15, 15});
		seedSessions(user1.getId(), task1.getId(), WEDNESDAY, new int[]{10, 10, 10, 10});

		String body = mockMvc.perform(get("/api/v1/ai/suggestions")
						.header("Authorization", "Bearer " + token1))
				.andReturn()
				.getResponse()
				.getContentAsString();
		UUID suggestionId = UUID.fromString(objectMapper.readTree(body).get(0).get("id").asText());

		mockMvc.perform(post("/api/v1/ai/suggestions/" + suggestionId + "/reject")
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("REJECTED"));

		assertEquals(0, ruleRepository.findAllByUserIdOrderByDayOfWeekAscStartTimeAsc(user1.getId()).size());
	}

	@Test
	void belowThresholdProducesNothing() throws Exception {
		seedSessions(user1.getId(), task1.getId(), MONDAY, new int[]{13, 13, 13, 14, 14, 14, 15, 15, 16});

		mockMvc.perform(get("/api/v1/ai/suggestions")
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(0));
	}

	@Test
	void existingPreferredRuleSuppressesSuggestion() throws Exception {
		seedSessions(user1.getId(), task1.getId(), MONDAY, new int[]{13, 13, 13, 14, 14, 14, 15, 15});
		seedSessions(user1.getId(), task1.getId(), WEDNESDAY, new int[]{10, 10, 10, 10});
		ruleRepository.save(new AvailabilityRule(
				UUID.randomUUID(), user1.getId(), 1,
				java.time.LocalTime.of(13, 0), java.time.LocalTime.of(16, 0),
				AvailabilityKind.PREFERRED, AvailabilitySource.MANUAL));

		mockMvc.perform(get("/api/v1/ai/suggestions")
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(0));
	}

	@Test
	void foreignSuggestionsAreRejected() throws Exception {
		seedSessions(user1.getId(), task1.getId(), MONDAY, new int[]{13, 13, 13, 14, 14, 14, 15, 15});
		seedSessions(user1.getId(), task1.getId(), WEDNESDAY, new int[]{10, 10, 10, 10});

		String body = mockMvc.perform(get("/api/v1/ai/suggestions")
						.header("Authorization", "Bearer " + token1))
				.andReturn()
				.getResponse()
				.getContentAsString();
		UUID suggestionId = UUID.fromString(objectMapper.readTree(body).get(0).get("id").asText());

		mockMvc.perform(post("/api/v1/ai/suggestions/" + suggestionId + "/accept")
						.header("Authorization", "Bearer " + token2))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.code").value("suggestion_not_found"));
	}

	private void seedSessions(UUID userId, UUID taskId, LocalDate date, int[] hours) {
		for (int hour : hours) {
			var start = date.atTime(hour, 0).atZone(ZONE).toInstant();
			WorkSession session = new WorkSession(
					UUID.randomUUID(), userId, taskId, start, TrackingMethod.TIMER);
			session.complete(start.plus(60, java.time.temporal.ChronoUnit.MINUTES), null);
			workSessionRepository.save(session);
		}
	}

	private User createUser() {
		return userRepository.save(new User(
				UUID.randomUUID(),
				"suggestion-" + UUID.randomUUID() + "@example.com",
				"hash",
				"Europe/Prague",
				"ru"));
	}
}
