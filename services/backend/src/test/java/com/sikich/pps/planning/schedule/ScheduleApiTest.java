package com.sikich.pps.planning.schedule;

import static org.junit.jupiter.api.Assertions.assertEquals;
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
import com.sikich.pps.planning.schedule.dto.ScheduleWindowResponse;
import com.sikich.pps.shared.security.JwtTokenService;
import com.sikich.pps.support.AbstractIntegrationTest;

import tools.jackson.databind.ObjectMapper;

@AutoConfigureMockMvc
@Transactional
class ScheduleApiTest extends AbstractIntegrationTest {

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
	void unauthenticatedRequestIsRejected() throws Exception {
		mockMvc.perform(get("/api/v1/schedule"))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void createWindowSuccessfully() throws Exception {
		String payload = """
				{"dayOfWeek":1,"startTime":"13:00","endTime":"16:00",
				 "windowType":"DEEP_WORK","priority":"HIGH"}
				""";

		mockMvc.perform(post("/api/v1/schedule")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content(payload))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.id").isNotEmpty())
				.andExpect(jsonPath("$.userId").value(user1.getId().toString()))
				.andExpect(jsonPath("$.dayOfWeek").value(1))
				.andExpect(jsonPath("$.startTime").value("13:00:00"))
				.andExpect(jsonPath("$.endTime").value("16:00:00"))
				.andExpect(jsonPath("$.windowType").value("DEEP_WORK"))
				.andExpect(jsonPath("$.priority").value("HIGH"));
	}

	@Test
	void createWindowWithDefaults() throws Exception {
		mockMvc.perform(post("/api/v1/schedule")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"dayOfWeek\":6,\"startTime\":\"10:00\",\"endTime\":\"12:00\"}"))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.windowType").value("FLEXIBLE"))
				.andExpect(jsonPath("$.priority").value("MEDIUM"));
	}

	@Test
	void createWindowRejectsInvertedTime() throws Exception {
		mockMvc.perform(post("/api/v1/schedule")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"dayOfWeek\":1,\"startTime\":\"16:00\",\"endTime\":\"13:00\"}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("invalid_schedule_window"));
	}

	@Test
	void createWindowRejectsBadDay() throws Exception {
		mockMvc.perform(post("/api/v1/schedule")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"dayOfWeek\":8,\"startTime\":\"10:00\",\"endTime\":\"12:00\"}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("validation_failed"));
	}

	@Test
	void overlappingWindowSameDayIsRejected() throws Exception {
		createWindow(token1, 1, "13:00", "16:00");

		mockMvc.perform(post("/api/v1/schedule")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"dayOfWeek\":1,\"startTime\":\"15:00\",\"endTime\":\"18:00\"}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("invalid_schedule_window"));

		mockMvc.perform(post("/api/v1/schedule")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"dayOfWeek\":1,\"startTime\":\"16:00\",\"endTime\":\"18:00\"}"))
				.andExpect(status().isCreated());

		mockMvc.perform(post("/api/v1/schedule")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"dayOfWeek\":2,\"startTime\":\"13:00\",\"endTime\":\"16:00\"}"))
				.andExpect(status().isCreated());
	}

	@Test
	void otherUserCanHaveSameSlot() throws Exception {
		createWindow(token1, 1, "13:00", "16:00");

		mockMvc.perform(post("/api/v1/schedule")
						.header("Authorization", "Bearer " + token2)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"dayOfWeek\":1,\"startTime\":\"13:00\",\"endTime\":\"16:00\"}"))
				.andExpect(status().isCreated());
	}

	@Test
	void getOwnWindowAndRejectForeignOne() throws Exception {
		UUID windowId = createWindow(token1, 3, "09:00", "12:00");

		mockMvc.perform(get("/api/v1/schedule/" + windowId)
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isOk());

		mockMvc.perform(get("/api/v1/schedule/" + windowId)
						.header("Authorization", "Bearer " + token2))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.code").value("schedule_window_not_found"));
	}

	@Test
	void listWindowsSupportsDayFilter() throws Exception {
		createWindow(token1, 1, "13:00", "16:00");
		createWindow(token1, 2, "10:00", "12:00");

		mockMvc.perform(get("/api/v1/schedule")
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(2));

		mockMvc.perform(get("/api/v1/schedule?dayOfWeek=2")
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(1))
				.andExpect(jsonPath("$[0].dayOfWeek").value(2));
	}

	@Test
	void updateWindow() throws Exception {
		UUID windowId = createWindow(token1, 1, "13:00", "16:00");

		mockMvc.perform(patch("/api/v1/schedule/" + windowId)
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"startTime\":\"14:00\",\"windowType\":\"LIGHT_WORK\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.startTime").value("14:00:00"))
				.andExpect(jsonPath("$.windowType").value("LIGHT_WORK"));

		mockMvc.perform(patch("/api/v1/schedule/" + windowId)
						.header("Authorization", "Bearer " + token2)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"startTime\":\"15:00\"}"))
				.andExpect(status().isNotFound());
	}

	@Test
	void updateToOverlappingSlotIsRejected() throws Exception {
		UUID windowId = createWindow(token1, 1, "10:00", "12:00");
		createWindow(token1, 1, "13:00", "16:00");

		mockMvc.perform(patch("/api/v1/schedule/" + windowId)
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"startTime\":\"11:00\",\"endTime\":\"14:00\"}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("invalid_schedule_window"));
	}

	@Test
	void deleteWindow() throws Exception {
		UUID windowId = createWindow(token1, 4, "09:00", "12:00");

		mockMvc.perform(delete("/api/v1/schedule/" + windowId)
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isNoContent());

		mockMvc.perform(get("/api/v1/schedule/" + windowId)
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isNotFound());
	}

	@Test
	void responseDeserializesToScheduleWindowResponse() throws Exception {
		String body = mockMvc.perform(post("/api/v1/schedule")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"dayOfWeek\":5,\"startTime\":\"09:00\",\"endTime\":\"11:00\"}"))
				.andExpect(status().isCreated())
				.andReturn()
				.getResponse()
				.getContentAsString();

		ScheduleWindowResponse response = objectMapper.readValue(body, ScheduleWindowResponse.class);

		assertEquals(5, response.dayOfWeek());
		assertEquals(WindowType.FLEXIBLE, response.windowType());
	}

	private UUID createWindow(String token, int day, String start, String end) throws Exception {
		String body = mockMvc.perform(post("/api/v1/schedule")
						.header("Authorization", "Bearer " + token)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"dayOfWeek\":%d,\"startTime\":\"%s\",\"endTime\":\"%s\"}"
								.formatted(day, start, end)))
				.andExpect(status().isCreated())
				.andReturn()
				.getResponse()
				.getContentAsString();
		return UUID.fromString(objectMapper.readTree(body).get("id").asText());
	}

	private User createUser() {
		return userRepository.save(new User(
				UUID.randomUUID(),
				"schedule-" + UUID.randomUUID() + "@example.com",
				"hash",
				"Europe/Prague",
				"ru"));
	}
}
