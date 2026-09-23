package com.sikich.pps.progress.recovery;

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
import com.sikich.pps.planning.task.Task;
import com.sikich.pps.planning.task.TaskPriority;
import com.sikich.pps.planning.task.TaskRepository;
import com.sikich.pps.planning.task.TaskType;
import com.sikich.pps.shared.security.JwtTokenService;
import com.sikich.pps.support.AbstractIntegrationTest;
import com.sikich.pps.tracking.skipreason.SkipReason;
import com.sikich.pps.tracking.worksession.TrackingMethod;
import com.sikich.pps.tracking.worksession.WorkSession;
import com.sikich.pps.tracking.worksession.WorkSessionRepository;

@AutoConfigureMockMvc
@Transactional
class RecoveryApiTest extends AbstractIntegrationTest {

	private static final ZoneId ZONE = ZoneId.of("Europe/Prague");

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private TaskRepository taskRepository;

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
				"recovery-" + UUID.randomUUID() + "@example.com",
				"hash",
				"Europe/Prague",
				"ru"));
		token = jwtTokenService.createAccessToken(user);
	}

	@Test
	void unauthenticatedRequestIsRejected() throws Exception {
		mockMvc.perform(get("/api/v1/recovery/status"))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void newUserWithoutHistoryIsNotInRecovery() throws Exception {
		mockMvc.perform(get("/api/v1/recovery/status")
						.header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.active").value(false))
				.andExpect(jsonPath("$.reasons.length()").value(0));
	}

	@Test
	void lowMomentumTriggersRecovery() throws Exception {
		LocalDate today = LocalDate.now(ZONE);
		for (int back = 10; back <= 19; back++) {
			completeSessionOn(today.minusDays(back), 10);
		}
		completeSessionOn(today.minusDays(2), 30);
		completeSessionOn(today.minusDays(1), 30);
		completeSessionOn(today, 30);

		mockMvc.perform(get("/api/v1/recovery/status")
						.header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.active").value(true))
				.andExpect(jsonPath("$.reasons[0]").value("LOW_MOMENTUM"));
	}

	@Test
	void belowBaselineTriggersRecovery() throws Exception {
		LocalDate today = LocalDate.now(ZONE);
		for (int back = 8; back <= 15; back++) {
			completeSessionOn(today.minusDays(back), 300);
		}
		completeSessionOn(today.minusDays(2), 120);
		completeSessionOn(today.minusDays(1), 120);
		completeSessionOn(today, 120);

		mockMvc.perform(get("/api/v1/recovery/status")
						.header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.active").value(true))
				.andExpect(jsonPath("$.reasons[0]").value("BELOW_BASELINE"));
	}

	@Test
	void skippedTasksTriggerRecovery() throws Exception {
		LocalDate today = LocalDate.now(ZONE);
		completeSessionOn(today, 240);
		for (int i = 0; i < 3; i++) {
			Task task = taskRepository.save(new Task(
					UUID.randomUUID(), user.getId(), null, "Skipped " + i, null,
					TaskType.DEEP_WORK, 30, null, null, null, TaskPriority.MEDIUM));
			task.skip(SkipReason.NO_TIME);
			taskRepository.saveAndFlush(task);
		}

		mockMvc.perform(get("/api/v1/recovery/status")
						.header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.active").value(true))
				.andExpect(jsonPath("$.reasons[0]").value("SKIPPED_TASKS"));
	}

	private void completeSessionOn(LocalDate date, int minutes) {
		var start = date.atTime(10, 0).atZone(ZONE).toInstant();
		WorkSession session = new WorkSession(
				UUID.randomUUID(), user.getId(), null, start, TrackingMethod.TIMER);
		session.complete(start.plus(minutes, ChronoUnit.MINUTES), null);
		workSessionRepository.saveAndFlush(session);
	}
}
