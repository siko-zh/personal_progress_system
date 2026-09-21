package com.sikich.pps.tracking.habit;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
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
import com.sikich.pps.planning.goal.Goal;
import com.sikich.pps.planning.goal.GoalPriority;
import com.sikich.pps.planning.goal.GoalRepository;
import com.sikich.pps.shared.security.JwtTokenService;
import com.sikich.pps.support.AbstractIntegrationTest;
import com.sikich.pps.tracking.habit.dto.HabitResponse;

import tools.jackson.databind.ObjectMapper;

@AutoConfigureMockMvc
@Transactional
class HabitApiTest extends AbstractIntegrationTest {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private GoalRepository goalRepository;

	@Autowired
	private AreaRepository areaRepository;

	@Autowired
	private HabitRepository habitRepository;

	@Autowired
	private JwtTokenService jwtTokenService;

	@Autowired
	private ObjectMapper objectMapper;

	private User user1;
	private User user2;
	private String token1;
	private String token2;
	private Area area1;

	@BeforeEach
	void setupData() {
		user1 = createUser();
		user2 = createUser();
		token1 = jwtTokenService.createAccessToken(user1);
		token2 = jwtTokenService.createAccessToken(user2);

		Goal goal = goalRepository.save(new Goal(
				UUID.randomUUID(), user1.getId(), "Java Backend", null, GoalPriority.HIGH, null, null));
		area1 = areaRepository.save(new Area(UUID.randomUUID(), goal.getId(), "Spring", null, 1));
	}

	@Test
	void unauthenticatedRequestIsRejected() throws Exception {
		mockMvc.perform(get("/api/v1/habits"))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void createHabitSuccessfully() throws Exception {
		String payload = """
				{"title":"Study Java","description":"Daily deep work","areaId":"%s",
				 "measurementType":"TIME","frequencyType":"TIMES_PER_WEEK",
				 "frequencyConfig":"{\\"times\\":4}",
				 "normalTarget":60,"minimumTarget":20,"targetUnit":"MINUTES",
				 "preferredTimeWindows":"[{\\"day\\":\\"MON\\",\\"start\\":\\"14:00\\",\\"end\\":\\"15:00\\"}]",
				 "priority":"HIGH"}
				""".formatted(area1.getId());

		mockMvc.perform(post("/api/v1/habits")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content(payload))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.id").isNotEmpty())
				.andExpect(jsonPath("$.userId").value(user1.getId().toString()))
				.andExpect(jsonPath("$.areaId").value(area1.getId().toString()))
				.andExpect(jsonPath("$.title").value("Study Java"))
				.andExpect(jsonPath("$.measurementType").value("TIME"))
				.andExpect(jsonPath("$.frequencyType").value("TIMES_PER_WEEK"))
				.andExpect(jsonPath("$.normalTarget").value(60))
				.andExpect(jsonPath("$.minimumTarget").value(20))
				.andExpect(jsonPath("$.active").value(true));
	}

	@Test
	void createHabitWithDefaults() throws Exception {
		mockMvc.perform(post("/api/v1/habits")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"title\":\"Read\"}"))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.measurementType").value("TIME"))
				.andExpect(jsonPath("$.frequencyType").value("DAILY"))
				.andExpect(jsonPath("$.priority").value("MEDIUM"))
				.andExpect(jsonPath("$.active").value(true));
	}

	@Test
	void createHabitWithForeignAreaIsRejected() throws Exception {
		Goal foreignGoal = goalRepository.save(new Goal(
				UUID.randomUUID(), user2.getId(), "Other", null, GoalPriority.LOW, null, null));
		Area foreignArea = areaRepository.save(new Area(UUID.randomUUID(), foreignGoal.getId(), "X", null, 1));
		String payload = """
				{"title":"Hijack","areaId":"%s"}
				""".formatted(foreignArea.getId());

		mockMvc.perform(post("/api/v1/habits")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content(payload))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.code").value("habit_not_found"));
	}

	@Test
	void createHabitRejectsMinimumExceedingNormal() throws Exception {
		mockMvc.perform(post("/api/v1/habits")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"title\":\"Bad\",\"normalTarget\":10,\"minimumTarget\":30}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("invalid_habit"));
	}

	@Test
	void createHabitRejectsInvalidJson() throws Exception {
		mockMvc.perform(post("/api/v1/habits")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"title\":\"Bad\",\"frequencyConfig\":\"{oops\"}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("invalid_habit"));
	}

	@Test
	void getOwnHabitAndRejectForeignOne() throws Exception {
		UUID habitId = createHabit(user1.getId());

		mockMvc.perform(get("/api/v1/habits/" + habitId)
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isOk());

		mockMvc.perform(get("/api/v1/habits/" + habitId)
						.header("Authorization", "Bearer " + token2))
				.andExpect(status().isNotFound());
	}

	@Test
	void listHabitsSupportsActiveAndAreaFilters() throws Exception {
		createHabit(user1.getId());
		UUID archivedId = createHabit(user1.getId());
		mockMvc.perform(delete("/api/v1/habits/" + archivedId)
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isNoContent());

		mockMvc.perform(get("/api/v1/habits")
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(2));

		mockMvc.perform(get("/api/v1/habits?active=true")
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(1));

		mockMvc.perform(get("/api/v1/habits?areaId=" + area1.getId())
						.header("Authorization", "Bearer " + token2))
				.andExpect(status().isNotFound());
	}

	@Test
	void updateHabit() throws Exception {
		UUID habitId = createHabit(user1.getId());

		mockMvc.perform(patch("/api/v1/habits/" + habitId)
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"title\":\"Study Java 90m\",\"normalTarget\":90}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.title").value("Study Java 90m"))
				.andExpect(jsonPath("$.normalTarget").value(90));

		mockMvc.perform(patch("/api/v1/habits/" + habitId)
						.header("Authorization", "Bearer " + token2)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"title\":\"Hacked\"}"))
				.andExpect(status().isNotFound());
	}

	@Test
	void deleteArchivesByDefaultAndHardDeletes() throws Exception {
		UUID habitId = createHabit(user1.getId());

		mockMvc.perform(delete("/api/v1/habits/" + habitId)
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isNoContent());

		mockMvc.perform(get("/api/v1/habits/" + habitId)
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.active").value(false));

		mockMvc.perform(delete("/api/v1/habits/" + habitId + "?hard=true")
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isNoContent());

		mockMvc.perform(get("/api/v1/habits/" + habitId)
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isNotFound());
	}

	@Test
	void fullFlowCreateHabitThenLogEntry() throws Exception {
		String body = mockMvc.perform(post("/api/v1/habits")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"title\":\"LeetCode\",\"measurementType\":\"COUNT\","
								+ "\"frequencyType\":\"DAILY\",\"normalTarget\":2,\"minimumTarget\":1,"
								+ "\"targetUnit\":\"TASKS\"}"))
				.andExpect(status().isCreated())
				.andReturn()
				.getResponse()
				.getContentAsString();
		HabitResponse habit = objectMapper.readValue(body, HabitResponse.class);
		assertEquals("LeetCode", habit.title());

		String today = LocalDate.now(ZoneId.of("Europe/Prague")).toString();
		mockMvc.perform(put("/api/v1/habits/%s/entries/%s".formatted(habit.id(), today))
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"status\":\"DONE\",\"value\":2}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("DONE"));
	}

	@Test
	void responseDeserializesToHabitResponse() throws Exception {
		String body = mockMvc.perform(post("/api/v1/habits")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"title\":\"DTO check\"}"))
				.andExpect(status().isCreated())
				.andReturn()
				.getResponse()
				.getContentAsString();

		HabitResponse response = objectMapper.readValue(body, HabitResponse.class);

		assertEquals("DTO check", response.title());
		assertEquals(MeasurementType.TIME, response.measurementType());
		assertTrue(response.active());
	}

	private UUID createHabit(UUID userId) {
		return habitRepository.save(new Habit(
				UUID.randomUUID(), userId, area1.getId(), "Habit " + UUID.randomUUID(), null,
				MeasurementType.TIME, FrequencyType.DAILY, null,
				30, 10, TargetUnit.MINUTES, null, null, null)).getId();
	}

	private User createUser() {
		return userRepository.save(new User(
				UUID.randomUUID(),
				"habit-api-" + UUID.randomUUID() + "@example.com",
				"hash",
				"Europe/Prague",
				"ru"));
	}
}
