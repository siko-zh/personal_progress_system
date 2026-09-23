package com.sikich.pps.progress.recovery;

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
import com.sikich.pps.shared.security.JwtTokenService;
import com.sikich.pps.support.AbstractIntegrationTest;
import com.sikich.pps.tracking.habit.FrequencyType;
import com.sikich.pps.tracking.habit.Habit;
import com.sikich.pps.tracking.habit.HabitRepository;
import com.sikich.pps.tracking.habit.MeasurementType;
import com.sikich.pps.tracking.habit.TargetUnit;

@AutoConfigureMockMvc
@Transactional
class RecoveryPlanApiTest extends AbstractIntegrationTest {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private HabitRepository habitRepository;

	@Autowired
	private JwtTokenService jwtTokenService;

	private User user;
	private String token;

	@BeforeEach
	void setupData() {
		user = userRepository.save(new User(
				UUID.randomUUID(),
				"recovery-plan-" + UUID.randomUUID() + "@example.com",
				"hash",
				"Europe/Prague",
				"ru"));
		token = jwtTokenService.createAccessToken(user);
	}

	@Test
	void unauthenticatedRequestIsRejected() throws Exception {
		mockMvc.perform(get("/api/v1/recovery/plan"))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void planTakesMinimumsOfUpToThreeTimeHabits() throws Exception {
		createHabit("Java", 90, 20);
		createHabit("Diploma", 60, 15);
		createHabit("English", 30, 10);
		createHabit("Fourth", 30, 5);

		mockMvc.perform(get("/api/v1/recovery/plan")
						.header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.totalMinutes").value(30))
				.andExpect(jsonPath("$.items.length()").value(3))
				.andExpect(jsonPath("$.items[0].minutes").value(5))
				.andExpect(jsonPath("$.items[0].habitId").exists());
	}

	@Test
	void ignoresHabitsWithoutMinimum() throws Exception {
		createHabit("No minimum", 60, null);

		mockMvc.perform(get("/api/v1/recovery/plan")
						.header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.totalMinutes").value(0))
				.andExpect(jsonPath("$.items.length()").value(0));
	}

	private void createHabit(String title, Integer normal, Integer minimum) {
		habitRepository.save(new Habit(
				UUID.randomUUID(), user.getId(), null, title, null,
				MeasurementType.TIME, FrequencyType.DAILY, null,
				normal, minimum, TargetUnit.MINUTES, null, null, null));
	}
}
