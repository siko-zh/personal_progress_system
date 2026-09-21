package com.sikich.pps.planning.goal;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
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
import com.sikich.pps.planning.goal.dto.CreateGoalRequest;
import com.sikich.pps.planning.goal.dto.UpdateGoalRequest;
import com.sikich.pps.shared.security.JwtTokenService;
import com.sikich.pps.support.AbstractIntegrationTest;

import tools.jackson.databind.ObjectMapper;

@AutoConfigureMockMvc
@Transactional
class GoalApiTest extends AbstractIntegrationTest {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private GoalRepository goalRepository;

	@Autowired
	private JwtTokenService jwtTokenService;

	@Autowired
	private ObjectMapper objectMapper;

	private User user1;
	private User user2;
	private String token1;
	private String token2;

	@BeforeEach
	void setupUsers() {
		user1 = userRepository.save(new User(
				UUID.randomUUID(),
				"goal-user1-" + UUID.randomUUID() + "@example.com",
				"hash",
				"Europe/Prague",
				"ru"));
		user2 = userRepository.save(new User(
				UUID.randomUUID(),
				"goal-user2-" + UUID.randomUUID() + "@example.com",
				"hash",
				"Europe/Prague",
				"ru"));

		token1 = jwtTokenService.createAccessToken(user1);
		token2 = jwtTokenService.createAccessToken(user2);
	}

	@Test
	void unauthenticatedRequestIsRejected() throws Exception {
		mockMvc.perform(get("/api/v1/goals"))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void createGoalSuccessfully() throws Exception {
		CreateGoalRequest request = new CreateGoalRequest(
				"Junior Java Developer",
				"Roadmap to junior backend engineer",
				GoalPriority.HIGH,
				LocalDate.of(2026, 1, 1),
				LocalDate.of(2026, 12, 31));

		mockMvc.perform(post("/api/v1/goals")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content(objectMapper.writeValueAsString(request)))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.id").isNotEmpty())
				.andExpect(jsonPath("$.userId").value(user1.getId().toString()))
				.andExpect(jsonPath("$.title").value("Junior Java Developer"))
				.andExpect(jsonPath("$.status").value("ACTIVE"))
				.andExpect(jsonPath("$.priority").value("HIGH"))
				.andExpect(jsonPath("$.startDate").value("2026-01-01"))
				.andExpect(jsonPath("$.targetDate").value("2026-12-31"));
	}

	@Test
	void createGoalFailsOnBlankTitle() throws Exception {
		CreateGoalRequest request = new CreateGoalRequest(
				"",
				"Description",
				GoalPriority.MEDIUM,
				null,
				null);

		mockMvc.perform(post("/api/v1/goals")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content(objectMapper.writeValueAsString(request)))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("validation_failed"));
	}

	@Test
	void createGoalFailsOnInvalidDates() throws Exception {
		CreateGoalRequest request = new CreateGoalRequest(
				"Invalid Date Goal",
				null,
				GoalPriority.MEDIUM,
				LocalDate.of(2027, 1, 1),
				LocalDate.of(2026, 1, 1));

		mockMvc.perform(post("/api/v1/goals")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content(objectMapper.writeValueAsString(request)))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("invalid_goal_dates"));
	}

	@Test
	void listGoalsReturnsOnlyUserGoalsAndSupportsStatusFilter() throws Exception {
		Goal goalActive = goalRepository.saveAndFlush(new Goal(
				UUID.randomUUID(), user1.getId(), "User 1 Active Goal", null, GoalPriority.MEDIUM, null, null));
		Goal goalArchived = goalRepository.saveAndFlush(new Goal(
				UUID.randomUUID(), user1.getId(), "User 1 Archived Goal", null, GoalPriority.LOW, null, null));
		goalArchived.archive();
		goalRepository.saveAndFlush(goalArchived);

		goalRepository.saveAndFlush(new Goal(
				UUID.randomUUID(), user2.getId(), "User 2 Goal", null, GoalPriority.HIGH, null, null));

		mockMvc.perform(get("/api/v1/goals")
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(2));

		mockMvc.perform(get("/api/v1/goals?status=ACTIVE")
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(1))
				.andExpect(jsonPath("$[0].title").value("User 1 Active Goal"));
	}

	@Test
	void getGoalByIdEnforcesOwnership() throws Exception {
		Goal goal = goalRepository.saveAndFlush(new Goal(
				UUID.randomUUID(), user1.getId(), "Owned Goal", null, GoalPriority.HIGH, null, null));

		mockMvc.perform(get("/api/v1/goals/" + goal.getId())
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.title").value("Owned Goal"));

		// User 2 cannot access User 1's goal -> 404 (ownership check)
		mockMvc.perform(get("/api/v1/goals/" + goal.getId())
						.header("Authorization", "Bearer " + token2))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.code").value("goal_not_found"));
	}

	@Test
	void updateGoalUpdatesFieldsAndEnforcesOwnership() throws Exception {
		Goal goal = goalRepository.saveAndFlush(new Goal(
				UUID.randomUUID(), user1.getId(), "Initial Title", null, GoalPriority.LOW, null, null));

		UpdateGoalRequest request = new UpdateGoalRequest(
				"Updated Title",
				"Updated Description",
				GoalPriority.HIGH,
				GoalStatus.COMPLETED,
				LocalDate.of(2026, 2, 1),
				LocalDate.of(2026, 11, 1));

		// User 2 cannot update User 1's goal
		mockMvc.perform(patch("/api/v1/goals/" + goal.getId())
						.header("Authorization", "Bearer " + token2)
						.contentType(MediaType.APPLICATION_JSON)
						.content(objectMapper.writeValueAsString(request)))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.code").value("goal_not_found"));

		// User 1 updates successfully
		mockMvc.perform(patch("/api/v1/goals/" + goal.getId())
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content(objectMapper.writeValueAsString(request)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.title").value("Updated Title"))
				.andExpect(jsonPath("$.description").value("Updated Description"))
				.andExpect(jsonPath("$.priority").value("HIGH"))
				.andExpect(jsonPath("$.status").value("COMPLETED"));
	}

	@Test
	void deleteGoalArchivesByDefaultAndEnforcesOwnership() throws Exception {
		Goal goal = goalRepository.saveAndFlush(new Goal(
				UUID.randomUUID(), user1.getId(), "To Archive", null, GoalPriority.LOW, null, null));

		// User 2 cannot delete User 1's goal
		mockMvc.perform(delete("/api/v1/goals/" + goal.getId())
						.header("Authorization", "Bearer " + token2))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.code").value("goal_not_found"));

		// User 1 soft deletes (archives by default)
		mockMvc.perform(delete("/api/v1/goals/" + goal.getId())
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isNoContent());

		Goal reloaded = goalRepository.findById(goal.getId()).orElseThrow();
		assertEquals(GoalStatus.ARCHIVED, reloaded.getStatus());
	}

	@Test
	void deleteGoalWithHardTruePermanentlyRemovesRow() throws Exception {
		Goal goal = goalRepository.saveAndFlush(new Goal(
				UUID.randomUUID(), user1.getId(), "To Permanently Delete", null, GoalPriority.LOW, null, null));

		mockMvc.perform(delete("/api/v1/goals/" + goal.getId() + "?hard=true")
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isNoContent());

		assertTrue(goalRepository.findById(goal.getId()).isEmpty());
	}
}
