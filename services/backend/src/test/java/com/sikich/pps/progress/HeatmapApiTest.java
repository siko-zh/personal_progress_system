package com.sikich.pps.progress;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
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
import com.sikich.pps.tracking.worksession.TrackingMethod;
import com.sikich.pps.tracking.worksession.WorkSession;
import com.sikich.pps.tracking.worksession.WorkSessionRepository;

@AutoConfigureMockMvc
@Transactional
class HeatmapApiTest extends AbstractIntegrationTest {

	private static final ZoneId ZONE = ZoneId.of("Europe/Prague");

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private WorkSessionRepository workSessionRepository;

	@Autowired
	private JwtTokenService jwtTokenService;

	private User user;
	private String token;

	@BeforeEach
	void setupData() {
		user = userRepository.save(new User(
				UUID.randomUUID(),
				"heatmap-" + UUID.randomUUID() + "@example.com",
				"hash",
				"Europe/Prague",
				"ru"));
		token = jwtTokenService.createAccessToken(user);
	}

	@Test
	void unauthenticatedRequestIsRejected() throws Exception {
		mockMvc.perform(get("/api/v1/progress/heatmap"))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void momentumHeatmapReflectsSnapshots() throws Exception {
		LocalDate today = LocalDate.now(ZONE);
		completeSessionOn(today.minusDays(1), 120);
		completeSessionOn(today, 60);

		mockMvc.perform(get("/api/v1/progress/heatmap")
						.header("Authorization", "Bearer " + token)
						.param("from", today.minusDays(1).toString())
						.param("to", today.toString())
						.param("metric", "MOMENTUM"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.metric").value("MOMENTUM"))
				.andExpect(jsonPath("$.days.length()").value(2))
				.andExpect(jsonPath("$.days[0].workMinutes").value(120))
				.andExpect(jsonPath("$.days[1].workMinutes").value(60))
				.andExpect(jsonPath("$.days[1].momentumScore").exists());
	}

	@Test
	void workMinutesMetricAggregatesActivity() throws Exception {
		LocalDate today = LocalDate.now(ZONE);
		completeSessionOn(today, 90);

		mockMvc.perform(get("/api/v1/progress/heatmap")
						.header("Authorization", "Bearer " + token)
						.param("from", today.toString())
						.param("to", today.toString())
						.param("metric", "WORK_MINUTES"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.metric").value("WORK_MINUTES"))
				.andExpect(jsonPath("$.days[0].value").value(90));
	}

	@Test
	void missingDaysScoreZero() throws Exception {
		LocalDate today = LocalDate.now(ZONE);

		mockMvc.perform(get("/api/v1/progress/heatmap")
						.header("Authorization", "Bearer " + token)
						.param("from", today.minusDays(2).toString())
						.param("to", today.toString()))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.days.length()").value(3))
				.andExpect(jsonPath("$.days[0].value").value(0))
				.andExpect(jsonPath("$.days[0].momentumScore", org.hamcrest.Matchers.nullValue()));
	}

	@Test
	void defaultRangeCoversHalfYear() throws Exception {
		mockMvc.perform(get("/api/v1/progress/heatmap")
						.header("Authorization", "Bearer " + token)
						.contentType(MediaType.APPLICATION_JSON))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.metric").value("MOMENTUM"))
				.andExpect(jsonPath("$.days.length()").value(180));
	}

	@Test
	void oversizedRangeIsRejected() throws Exception {
		LocalDate today = LocalDate.now(ZONE);

		mockMvc.perform(get("/api/v1/progress/heatmap")
						.header("Authorization", "Bearer " + token)
						.param("from", today.minusDays(400).toString())
						.param("to", today.toString()))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("invalid_progress"));
	}

	@Test
	void invertedRangeIsRejected() throws Exception {
		LocalDate today = LocalDate.now(ZONE);

		mockMvc.perform(get("/api/v1/progress/heatmap")
						.header("Authorization", "Bearer " + token)
						.param("from", today.toString())
						.param("to", today.minusDays(1).toString()))
				.andExpect(status().isBadRequest());
	}

	private void completeSessionOn(LocalDate date, int minutes) {
		var start = date.atTime(10, 0).atZone(ZONE).toInstant();
		WorkSession session = new WorkSession(
				UUID.randomUUID(), user.getId(), null, start, TrackingMethod.TIMER);
		session.complete(start.plus(minutes, ChronoUnit.MINUTES), null);
		workSessionRepository.saveAndFlush(session);
	}
}
