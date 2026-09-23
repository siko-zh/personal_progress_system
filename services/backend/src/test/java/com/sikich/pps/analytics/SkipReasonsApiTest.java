package com.sikich.pps.analytics;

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
import com.sikich.pps.planning.task.Task;
import com.sikich.pps.planning.task.TaskPriority;
import com.sikich.pps.planning.task.TaskRepository;
import com.sikich.pps.planning.task.TaskType;
import com.sikich.pps.shared.security.JwtTokenService;
import com.sikich.pps.support.AbstractIntegrationTest;
import com.sikich.pps.tracking.skipreason.SkipReason;

@AutoConfigureMockMvc
@Transactional
class SkipReasonsApiTest extends AbstractIntegrationTest {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private TaskRepository taskRepository;

	@Autowired
	private JwtTokenService jwtTokenService;

	private User user;
	private String token;

	@BeforeEach
	void setupData() {
		user = userRepository.save(new User(
				UUID.randomUUID(),
				"skip-stats-" + UUID.randomUUID() + "@example.com",
				"hash",
				"Europe/Prague",
				"ru"));
		token = jwtTokenService.createAccessToken(user);
	}

	@Test
	void unauthenticatedRequestIsRejected() throws Exception {
		mockMvc.perform(get("/api/v1/analytics/skip-reasons"))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void aggregatesReasonsByFrequency() throws Exception {
		createSkippedTask(SkipReason.NO_TIME);
		createSkippedTask(SkipReason.NO_TIME);
		createSkippedTask(SkipReason.TIRED);

		mockMvc.perform(get("/api/v1/analytics/skip-reasons")
						.header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(2))
				.andExpect(jsonPath("$[0].reason").value("NO_TIME"))
				.andExpect(jsonPath("$[0].count").value(2))
				.andExpect(jsonPath("$[0].label").value("No time"))
				.andExpect(jsonPath("$[1].reason").value("TIRED"));
	}

	@Test
	void emptyHistoryReturnsEmptyList() throws Exception {
		mockMvc.perform(get("/api/v1/analytics/skip-reasons")
						.header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(0));
	}

	private void createSkippedTask(SkipReason reason) {
		Task task = new Task(
				UUID.randomUUID(), user.getId(), null, "Skipped " + UUID.randomUUID(), null,
				TaskType.DEEP_WORK, 30, null, null, null, TaskPriority.MEDIUM);
		task.skip(reason);
		taskRepository.saveAndFlush(task);
	}
}
