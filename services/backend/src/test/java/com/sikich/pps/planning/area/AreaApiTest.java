package com.sikich.pps.planning.area;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.identity.user.User;
import com.sikich.pps.identity.user.UserRepository;
import com.sikich.pps.planning.goal.Goal;
import com.sikich.pps.planning.goal.GoalPriority;
import com.sikich.pps.planning.goal.GoalRepository;
import com.sikich.pps.shared.security.JwtTokenService;
import com.sikich.pps.support.AbstractIntegrationTest;

@AutoConfigureMockMvc
@Transactional
class AreaApiTest extends AbstractIntegrationTest {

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

	private User user1;
	private User user2;
	private String token1;
	private String token2;
	private Goal goal;
	private Area area;

	@BeforeEach
	void setupData() {
		user1 = createUser();
		user2 = createUser();
		token1 = jwtTokenService.createAccessToken(user1);
		token2 = jwtTokenService.createAccessToken(user2);

		goal = goalRepository.save(new Goal(
				UUID.randomUUID(), user1.getId(), "Java Backend", null, GoalPriority.HIGH, null, null));
		area = areaRepository.save(new Area(UUID.randomUUID(), goal.getId(), "Spring", null, 1));
	}

	@Test
	void unauthenticatedRequestIsRejected() throws Exception {
		mockMvc.perform(get("/api/v1/areas"))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void listAreasByGoal() throws Exception {
		mockMvc.perform(get("/api/v1/areas")
						.header("Authorization", "Bearer " + token1)
						.param("goalId", goal.getId().toString()))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(1))
				.andExpect(jsonPath("$[0].title").value("Spring"))
				.andExpect(jsonPath("$[0].goalId").value(goal.getId().toString()));
	}

	@Test
	void listAllOwnAreas() throws Exception {
		mockMvc.perform(get("/api/v1/areas")
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(1));
	}

	@Test
	void foreignGoalIsRejected() throws Exception {
		mockMvc.perform(get("/api/v1/areas")
						.header("Authorization", "Bearer " + token2)
						.param("goalId", goal.getId().toString()))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.code").value("area_not_found"));
	}

	@Test
	void getOwnAreaAndRejectForeignOne() throws Exception {
		mockMvc.perform(get("/api/v1/areas/" + area.getId())
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.title").value("Spring"));

		mockMvc.perform(get("/api/v1/areas/" + area.getId())
						.header("Authorization", "Bearer " + token2))
				.andExpect(status().isNotFound());
	}

	private User createUser() {
		return userRepository.save(new User(
				UUID.randomUUID(),
				"area-api-" + UUID.randomUUID() + "@example.com",
				"hash",
				"Europe/Prague",
				"ru"));
	}
}
