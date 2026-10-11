package com.sikich.pps.planning.ai;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalTime;
import java.time.ZoneId;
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
import com.sikich.pps.planning.availability.AvailabilityKind;
import com.sikich.pps.planning.availability.AvailabilityRule;
import com.sikich.pps.planning.availability.AvailabilityRuleRepository;
import com.sikich.pps.planning.availability.AvailabilitySource;
import com.sikich.pps.planning.task.TaskRepository;
import com.sikich.pps.planning.task.ScheduleSource;
import com.sikich.pps.planning.task.Task;
import com.sikich.pps.planning.task.TaskPriority;
import com.sikich.pps.shared.security.JwtTokenService;
import com.sikich.pps.support.AbstractIntegrationTest;
import com.sikich.pps.tracking.habit.FrequencyType;
import com.sikich.pps.tracking.habit.Habit;
import com.sikich.pps.tracking.habit.HabitPriority;
import com.sikich.pps.tracking.habit.HabitRepository;
import com.sikich.pps.tracking.habit.MeasurementType;
import com.sikich.pps.tracking.habit.TargetUnit;

@AutoConfigureMockMvc
@Transactional
@Import(NaturalLanguagePlanApiTest.FakeProviderConfig.class)
class NaturalLanguagePlanApiTest extends AbstractIntegrationTest {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private HabitRepository habitRepository;

	@Autowired
	private AvailabilityRuleRepository ruleRepository;

	@Autowired
	private PlanProposalRepository proposalRepository;

	@Autowired
	private TaskRepository taskRepository;

	@Autowired
	private JwtTokenService jwtTokenService;

	private User user;
	private Habit habit;
	private String token;

	@BeforeEach
	void setupData() {
		user = userRepository.save(new User(
				UUID.randomUUID(),
				"natural-plan-" + UUID.randomUUID() + "@example.com",
				"hash",
				"Asia/Almaty",
				"ru"));
		token = jwtTokenService.createAccessToken(user);
		habit = habitRepository.save(new Habit(
				UUID.randomUUID(), user.getId(), null, "Учить Java", null,
				MeasurementType.TIME, FrequencyType.TIMES_PER_WEEK, "{\"times\":3}",
				60, 20, TargetUnit.MINUTES, null, null, HabitPriority.HIGH));
		ruleRepository.save(new AvailabilityRule(
				UUID.randomUUID(), user.getId(), 4,
				LocalTime.of(13, 0), LocalTime.of(17, 0),
				AvailabilityKind.AVAILABLE, AvailabilitySource.MANUAL));
		FakeProviderConfig.cannedResponse = responseFor(habit.getId());
		FakeProviderConfig.lastInput = null;
	}

	@Test
	void unauthenticatedRequestIsRejected() throws Exception {
		mockMvc.perform(post("/api/v1/ai/plan-proposals")
					.contentType(MediaType.APPLICATION_JSON)
					.content(requestBody()))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void matchedHabitProducesPendingProposalWithoutScheduling() throws Exception {
		mockMvc.perform(post("/api/v1/ai/plan-proposals")
					.header("Authorization", "Bearer " + token)
					.contentType(MediaType.APPLICATION_JSON)
					.content(requestBody()))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.interpretation").value("План для Java на сегодня"))
				.andExpect(jsonPath("$.proposals.length()").value(1))
				.andExpect(jsonPath("$.proposals[0].habitId").value(habit.getId().toString()))
				.andExpect(jsonPath("$.proposals[0].status").value("PENDING"))
				.andExpect(jsonPath("$.proposals[0].weekStart").value("2026-10-01"))
				.andExpect(jsonPath("$.proposals[0].weekEnd").value("2026-10-01"))
				.andExpect(jsonPath("$.proposals[0].candidates.length()").value(1));

		assertEquals(1, proposalRepository.count());
		assertEquals(0, taskRepository.findAllByUserIdOrderByCreatedAtDesc(user.getId()).size());
		assertTrue(FakeProviderConfig.lastInput.contains(habit.getId().toString()));
		assertTrue(FakeProviderConfig.lastInput.contains("2026-10-01"));
	}

	@Test
	void unknownHabitFromModelIsRejectedWithoutCreatingProposal() throws Exception {
		FakeProviderConfig.cannedResponse = responseFor(UUID.randomUUID());

		mockMvc.perform(post("/api/v1/ai/plan-proposals")
					.header("Authorization", "Bearer " + token)
					.contentType(MediaType.APPLICATION_JSON)
					.content(requestBody()))
				.andExpect(status().isUnprocessableEntity())
				.andExpect(jsonPath("$.code").value("invalid_proposal"));

		assertEquals(0, proposalRepository.count());
	}

	@Test
	void emptySelectionIsRejectedWithoutFallingBackToAllHabits() throws Exception {
		FakeProviderConfig.cannedResponse = """
				{"habitIds":[],"interpretation":"Не нашёл подходящую привычку"}
				""";

		mockMvc.perform(post("/api/v1/ai/plan-proposals")
					.header("Authorization", "Bearer " + token)
					.contentType(MediaType.APPLICATION_JSON)
					.content(requestBody()))
				.andExpect(status().isUnprocessableEntity())
				.andExpect(jsonPath("$.code").value("invalid_proposal"));

		assertEquals(0, proposalRepository.count());
	}

	@Test
	void invalidModelJsonIsRejected() throws Exception {
		FakeProviderConfig.cannedResponse = "not-json";

		mockMvc.perform(post("/api/v1/ai/plan-proposals")
					.header("Authorization", "Bearer " + token)
					.contentType(MediaType.APPLICATION_JSON)
					.content(requestBody()))
				.andExpect(status().isUnprocessableEntity())
				.andExpect(jsonPath("$.code").value("invalid_proposal"));
	}

	@Test
	void alreadyScheduledHabitIsNotSentToTheModel() throws Exception {
		ZoneId zone = ZoneId.of("Asia/Almaty");
		taskRepository.save(new Task(
				UUID.randomUUID(), user.getId(), habit.getAreaId(), habit.getId(), habit.getTitle(),
				null, null, 60, 20,
				java.time.LocalDate.of(2026, 10, 1).atTime(13, 0).atZone(zone).toInstant(),
				java.time.LocalDate.of(2026, 10, 1).atTime(14, 0).atZone(zone).toInstant(),
				TaskPriority.HIGH, ScheduleSource.MANUAL));

		mockMvc.perform(post("/api/v1/ai/plan-proposals")
					.header("Authorization", "Bearer " + token)
					.contentType(MediaType.APPLICATION_JSON)
					.content(requestBody()))
				.andExpect(status().isUnprocessableEntity())
				.andExpect(jsonPath("$.code").value("invalid_proposal"));

		assertEquals(null, FakeProviderConfig.lastInput);
		assertEquals(0, proposalRepository.count());
	}

	private String requestBody() {
		return """
				{"text":"Найди сегодня время для Java","date":"2026-10-01","horizonDays":1}
				""";
	}

	private static String responseFor(UUID habitId) {
		return """
				{"habitIds":["%s"],"interpretation":"План для Java на сегодня"}
				""".formatted(habitId);
	}

	@TestConfiguration
	static class FakeProviderConfig {

		static volatile String cannedResponse;
		static volatile String lastInput;

		@Bean
		@Primary
		PlanningModelProvider fakePlanningModelProvider() {
			return (systemPrompt, userInput) -> {
				lastInput = userInput;
				return cannedResponse;
			};
		}
	}
}
