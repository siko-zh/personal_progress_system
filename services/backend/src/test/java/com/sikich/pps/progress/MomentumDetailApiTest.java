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
class MomentumDetailApiTest extends AbstractIntegrationTest {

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
				"momentum-detail-" + UUID.randomUUID() + "@example.com",
				"hash",
				"Europe/Prague",
				"ru"));
		token = jwtTokenService.createAccessToken(user);
	}

	@Test
	void unauthenticatedRequestIsRejected() throws Exception {
		mockMvc.perform(get("/api/v1/progress/momentum"))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void currentMomentumWithBreakdown() throws Exception {
		completeSessionOn(LocalDate.now(ZONE), 120);

		mockMvc.perform(get("/api/v1/progress/momentum")
						.header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.score").value(27))
				.andExpect(jsonPath("$.weekChange").value(27))
				.andExpect(jsonPath("$.streak").value(1))
				.andExpect(jsonPath("$.trend7d").value(27.0))
				.andExpect(jsonPath("$.trend14d").value(13.5))
				.andExpect(jsonPath("$.trend30d").value(13.5))
				.andExpect(jsonPath("$.breakdown.workScore").value(25.0))
				.andExpect(jsonPath("$.breakdown.goalScore").value(0.0))
				.andExpect(jsonPath("$.minimumDayMaintained").value(true))
				.andExpect(jsonPath("$.algorithmVersion").value("1.0"));
	}

	@Test
	void emptyDayScoresZero() throws Exception {
		mockMvc.perform(get("/api/v1/progress/momentum")
						.header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.score").value(0))
				.andExpect(jsonPath("$.streak").value(0))
				.andExpect(jsonPath("$.minimumDayMaintained").value(false));
	}

	private void completeSessionOn(LocalDate date, int minutes) {
		var start = date.atTime(10, 0).atZone(ZONE).toInstant();
		WorkSession session = new WorkSession(
				UUID.randomUUID(), user.getId(), null, start, TrackingMethod.TIMER);
		session.complete(start.plus(minutes, ChronoUnit.MINUTES), null);
		workSessionRepository.saveAndFlush(session);
	}
}
