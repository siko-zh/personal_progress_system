package com.sikich.pps.tracking.habit;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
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
import com.sikich.pps.shared.security.JwtTokenService;
import com.sikich.pps.support.AbstractIntegrationTest;

@AutoConfigureMockMvc
@Transactional
class HabitRevisionApiTest extends AbstractIntegrationTest {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private HabitRepository habitRepository;

	@Autowired
	private HabitEntryRepository habitEntryRepository;

	@Autowired
	private HabitRevisionRepository habitRevisionRepository;

	@Autowired
	private JwtTokenService jwtTokenService;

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
				30, 10, TargetUnit.MINUTES, null, null, null));
	}

	@Test
	void updateCreatesRevisionWithDiff() throws Exception {
		mockMvc.perform(patch("/api/v1/habits/" + habit.getId())
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"title\":\"Study Java 90m\",\"normalTarget\":90}"))
				.andExpect(status().isOk());

		mockMvc.perform(get("/api/v1/habits/" + habit.getId() + "/revisions")
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(1))
				.andExpect(jsonPath("$[0].version").value(1))
				.andExpect(jsonPath("$[0].source").value("USER_UI"))
				.andExpect(jsonPath("$[0].previousValues.title").value("Study Java"))
				.andExpect(jsonPath("$[0].newValues.title").value("Study Java 90m"))
				.andExpect(jsonPath("$[0].previousValues.normalTarget").value(30))
				.andExpect(jsonPath("$[0].newValues.normalTarget").value(90));

		HabitRevision revision = habitRevisionRepository
				.findAllByHabitIdOrderByVersionAsc(habit.getId()).get(0);
		assertEquals(2, revision.getChangedFields().size());
		assertEquals(1, revision.getVersion());
	}

	@Test
	void noChangeCreatesNoRevision() throws Exception {
		mockMvc.perform(patch("/api/v1/habits/" + habit.getId())
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"title\":\"Study Java\",\"normalTarget\":30}"))
				.andExpect(status().isOk());

		mockMvc.perform(get("/api/v1/habits/" + habit.getId() + "/revisions")
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(0));
	}

	@Test
	void versionsIncrementAcrossUpdates() throws Exception {
		mockMvc.perform(patch("/api/v1/habits/" + habit.getId())
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"normalTarget\":60}"))
				.andExpect(status().isOk());

		mockMvc.perform(patch("/api/v1/habits/" + habit.getId())
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"normalTarget\":90}"))
				.andExpect(status().isOk());

		mockMvc.perform(get("/api/v1/habits/" + habit.getId() + "/revisions")
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(2))
				.andExpect(jsonPath("$[0].version").value(1))
				.andExpect(jsonPath("$[1].version").value(2))
				.andExpect(jsonPath("$[0].previousValues.normalTarget").value(30))
				.andExpect(jsonPath("$[1].previousValues.normalTarget").value(60));
	}

	@Test
	void historicalEntrySurvivesHabitEdit() throws Exception {
		LocalDate today = LocalDate.now(ZoneId.of("Europe/Prague"));

		mockMvc.perform(put("/api/v1/habits/{habitId}/entries/{date}", habit.getId(), today)
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"status\":\"MINIMUM\",\"value\":15,\"note\":\"tired day\"}"))
				.andExpect(status().isOk());

		mockMvc.perform(patch("/api/v1/habits/" + habit.getId())
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"title\":\"Study Java 90m\",\"normalTarget\":90,\"minimumTarget\":20}"))
				.andExpect(status().isOk());

		HabitEntry entry = habitEntryRepository
				.findByHabitIdAndLocalDate(habit.getId(), today).orElseThrow();

		assertEquals(HabitEntryStatus.MINIMUM, entry.getStatus());
		assertEquals(Integer.valueOf(15), entry.getValue());
		assertEquals("tired day", entry.getNote());
	}

	@Test
	void revisionsOfForeignHabitAreRejected() throws Exception {
		mockMvc.perform(get("/api/v1/habits/" + habit.getId() + "/revisions")
						.header("Authorization", "Bearer " + token2))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.code").value("habit_not_found"));
	}

	@Test
	void unauthenticatedRevisionsAreRejected() throws Exception {
		mockMvc.perform(get("/api/v1/habits/" + habit.getId() + "/revisions"))
				.andExpect(status().isUnauthorized());
	}

	private User createUser() {
		return userRepository.save(new User(
				UUID.randomUUID(),
				"revision-" + UUID.randomUUID() + "@example.com",
				"hash",
				"Europe/Prague",
				"ru"));
	}
}
