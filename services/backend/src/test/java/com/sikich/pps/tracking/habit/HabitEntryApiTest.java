package com.sikich.pps.tracking.habit;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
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
import com.sikich.pps.shared.security.JwtTokenService;
import com.sikich.pps.support.AbstractIntegrationTest;

@AutoConfigureMockMvc
@Transactional
class HabitEntryApiTest extends AbstractIntegrationTest {

	private static final ZoneId USER_ZONE = ZoneId.of("Europe/Prague");

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private HabitRepository habitRepository;

	@Autowired
	private HabitEntryRepository habitEntryRepository;

	@Autowired
	private JwtTokenService jwtTokenService;

	private User user1;
	private User user2;
	private String token1;
	private String token2;
	private Habit timeHabit;
	private Habit booleanHabit;

	@BeforeEach
	void setupData() {
		user1 = createUser();
		user2 = createUser();
		token1 = jwtTokenService.createAccessToken(user1);
		token2 = jwtTokenService.createAccessToken(user2);

		timeHabit = habitRepository.save(new Habit(
				UUID.randomUUID(), user1.getId(), null, "Study Java", null,
				MeasurementType.TIME, FrequencyType.DAILY, null,
				60, 20, TargetUnit.MINUTES, null, null, null));
		booleanHabit = habitRepository.save(new Habit(
				UUID.randomUUID(), user1.getId(), null, "Take creatine", null,
				MeasurementType.BOOLEAN, FrequencyType.DAILY, null,
				null, null, null, null, null, null));
	}

	@Test
	void unauthenticatedRequestIsRejected() throws Exception {
		mockMvc.perform(put("/api/v1/habits/{habitId}/entries/{date}",
						timeHabit.getId(), LocalDate.now(USER_ZONE))
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"status\":\"DONE\",\"value\":65}"))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void logDoneEntry() throws Exception {
		LocalDate today = LocalDate.now(USER_ZONE);

		mockMvc.perform(aput(entryUrl(timeHabit.getId(), today), token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"status\":\"DONE\",\"value\":65,\"note\":\"Deep chapter 4\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("DONE"))
				.andExpect(jsonPath("$.value").value(65))
				.andExpect(jsonPath("$.localDate").value(today.toString()))
				.andExpect(jsonPath("$.skipReason", org.hamcrest.Matchers.nullValue()));
	}

	@Test
	void logMinimumEntry() throws Exception {
		LocalDate today = LocalDate.now(USER_ZONE);

		mockMvc.perform(aput(entryUrl(timeHabit.getId(), today), token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"status\":\"MINIMUM\",\"value\":25}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("MINIMUM"));
	}

	@Test
	void upsertOverwritesSameDayEntry() throws Exception {
		LocalDate today = LocalDate.now(USER_ZONE);

		mockMvc.perform(aput(entryUrl(timeHabit.getId(), today), token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"status\":\"MINIMUM\",\"value\":25}"))
				.andExpect(status().isOk());

		mockMvc.perform(aput(entryUrl(timeHabit.getId(), today), token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"status\":\"DONE\",\"value\":70}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("DONE"));

		var entries = habitEntryRepository.findAllByHabitIdAndLocalDateBetweenOrderByLocalDateAsc(
				timeHabit.getId(), today, today);
		assertEquals(1, entries.size());
		assertEquals(Integer.valueOf(70), entries.get(0).getValue());
	}

	@Test
	void doneBelowNormalIsRejected() throws Exception {
		mockMvc.perform(aput(entryUrl(timeHabit.getId(), LocalDate.now(USER_ZONE)), token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"status\":\"DONE\",\"value\":30}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("invalid_entry"));
	}

	@Test
	void minimumBelowMinimumIsRejected() throws Exception {
		mockMvc.perform(aput(entryUrl(timeHabit.getId(), LocalDate.now(USER_ZONE)), token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"status\":\"MINIMUM\",\"value\":5}"))
				.andExpect(status().isBadRequest());
	}

	@Test
	void doneWithoutValueIsRejected() throws Exception {
		mockMvc.perform(aput(entryUrl(timeHabit.getId(), LocalDate.now(USER_ZONE)), token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"status\":\"DONE\"}"))
				.andExpect(status().isBadRequest());
	}

	@Test
	void skippedEntryRequiresReason() throws Exception {
		LocalDate today = LocalDate.now(USER_ZONE);

		mockMvc.perform(aput(entryUrl(timeHabit.getId(), today), token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"status\":\"SKIPPED\"}"))
				.andExpect(status().isBadRequest());

		mockMvc.perform(aput(entryUrl(timeHabit.getId(), today), token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"status\":\"SKIPPED\",\"skipReason\":\"TIRED\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("SKIPPED"))
				.andExpect(jsonPath("$.skipReason").value("TIRED"));
	}

	@Test
	void reasonOnNonSkippedEntryIsRejected() throws Exception {
		mockMvc.perform(aput(entryUrl(timeHabit.getId(), LocalDate.now(USER_ZONE)), token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"status\":\"DONE\",\"value\":65,\"skipReason\":\"TIRED\"}"))
				.andExpect(status().isBadRequest());
	}

	@Test
	void booleanHabitAcceptsDoneWithoutValue() throws Exception {
		mockMvc.perform(aput(entryUrl(booleanHabit.getId(), LocalDate.now(USER_ZONE)), token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"status\":\"DONE\"}"))
				.andExpect(status().isOk());

		mockMvc.perform(aput(entryUrl(booleanHabit.getId(), LocalDate.now(USER_ZONE)), token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"status\":\"DONE\",\"value\":1}"))
				.andExpect(status().isBadRequest());
	}

	@Test
	void futureDateIsRejected() throws Exception {
		LocalDate tomorrow = LocalDate.now(USER_ZONE).plusDays(1);

		mockMvc.perform(aput(entryUrl(timeHabit.getId(), tomorrow), token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"status\":\"DONE\",\"value\":65}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("invalid_entry"));
	}

	@Test
	void foreignHabitIsRejected() throws Exception {
		mockMvc.perform(aput(entryUrl(timeHabit.getId(), LocalDate.now(USER_ZONE)), token2)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"status\":\"DONE\",\"value\":65}"))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.code").value("habit_not_found"));
	}

	@Test
	void listEntriesInRange() throws Exception {
		LocalDate today = LocalDate.now(USER_ZONE);

		logEntry(timeHabit.getId(), today.minusDays(2), token1, "{\"status\":\"DONE\",\"value\":65}");
		logEntry(timeHabit.getId(), today.minusDays(1), token1, "{\"status\":\"MINIMUM\",\"value\":25}");
		logEntry(timeHabit.getId(), today, token1, "{\"status\":\"DONE\",\"value\":70}");

		mockMvc.perform(get("/api/v1/habits/{habitId}/entries", timeHabit.getId())
						.header("Authorization", "Bearer " + token1)
						.param("from", today.minusDays(1).toString())
						.param("to", today.toString()))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(2))
				.andExpect(jsonPath("$[0].localDate").value(today.minusDays(1).toString()))
				.andExpect(jsonPath("$[1].localDate").value(today.toString()));
	}

	@Test
	void listEntriesDefaultsToLast30Days() throws Exception {
		LocalDate today = LocalDate.now(USER_ZONE);
		logEntry(timeHabit.getId(), today, token1, "{\"status\":\"DONE\",\"value\":65}");

		mockMvc.perform(get("/api/v1/habits/{habitId}/entries", timeHabit.getId())
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(1));
	}

	private void logEntry(UUID habitId, LocalDate date, String token, String payload) throws Exception {
		mockMvc.perform(put("/api/v1/habits/{habitId}/entries/{date}", habitId, date)
						.header("Authorization", "Bearer " + token)
						.contentType(MediaType.APPLICATION_JSON)
						.content(payload))
				.andExpect(status().isOk());
	}

	private org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder aput(
			String url, String token) {
		return put(url).header("Authorization", "Bearer " + token);
	}

	private String entryUrl(UUID habitId, LocalDate date) {
		return "/api/v1/habits/%s/entries/%s".formatted(habitId, date);
	}

	private User createUser() {
		return userRepository.save(new User(
				UUID.randomUUID(),
				"entry-" + UUID.randomUUID() + "@example.com",
				"hash",
				"Europe/Prague",
				"ru"));
	}
}
