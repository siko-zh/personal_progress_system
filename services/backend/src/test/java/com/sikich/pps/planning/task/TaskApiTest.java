package com.sikich.pps.planning.task;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Instant;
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
import com.sikich.pps.planning.task.dto.TaskResponse;
import com.sikich.pps.shared.security.JwtTokenService;
import com.sikich.pps.support.AbstractIntegrationTest;

import tools.jackson.databind.ObjectMapper;

@AutoConfigureMockMvc
@Transactional
class TaskApiTest extends AbstractIntegrationTest {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private GoalRepository goalRepository;

	@Autowired
	private AreaRepository areaRepository;

	@Autowired
	private TaskRepository taskRepository;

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
		user1 = userRepository.save(new User(
				UUID.randomUUID(),
				"task-user1-" + UUID.randomUUID() + "@example.com",
				"hash",
				"Europe/Prague",
				"ru"));
		user2 = userRepository.save(new User(
				UUID.randomUUID(),
				"task-user2-" + UUID.randomUUID() + "@example.com",
				"hash",
				"Europe/Prague",
				"ru"));

		token1 = jwtTokenService.createAccessToken(user1);
		token2 = jwtTokenService.createAccessToken(user2);

		Goal goal = goalRepository.save(new Goal(
				UUID.randomUUID(), user1.getId(), "Java Backend", null, GoalPriority.HIGH, null, null));
		area1 = areaRepository.save(new Area(UUID.randomUUID(), goal.getId(), "Spring", null, 1));
	}

	@Test
	void unauthenticatedRequestIsRejected() throws Exception {
		mockMvc.perform(get("/api/v1/tasks"))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void createTaskSuccessfully() throws Exception {
		String payload = """
				{"title":"Kafka consumer","description":"Implement consumer","areaId":"%s",
				 "taskType":"DEEP_WORK","estimatedMinutes":90,"minimumMinutes":20,
				 "priority":"HIGH",
				 "scheduledStart":"2026-09-25T10:00:00Z","scheduledEnd":"2026-09-25T11:30:00Z"}
				""".formatted(area1.getId());

		mockMvc.perform(post("/api/v1/tasks")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content(payload))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.id").isNotEmpty())
				.andExpect(jsonPath("$.userId").value(user1.getId().toString()))
				.andExpect(jsonPath("$.areaId").value(area1.getId().toString()))
				.andExpect(jsonPath("$.title").value("Kafka consumer"))
				.andExpect(jsonPath("$.status").value("TODO"))
				.andExpect(jsonPath("$.estimatedMinutes").value(90))
				.andExpect(jsonPath("$.minimumMinutes").value(20))
				.andExpect(jsonPath("$.scheduledStart").exists());
	}

	@Test
	void createTaskWithoutArea() throws Exception {
		String payload = """
				{"title":"Read docs","estimatedMinutes":30}
				""";

		mockMvc.perform(post("/api/v1/tasks")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content(payload))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.areaId", org.hamcrest.Matchers.nullValue()))
				.andExpect(jsonPath("$.taskType").value("DEEP_WORK"));
	}

	@Test
	void createTaskWithForeignAreaIsRejected() throws Exception {
		Goal foreignGoal = goalRepository.save(new Goal(
				UUID.randomUUID(), user2.getId(), "Other", null, GoalPriority.LOW, null, null));
		Area foreignArea = areaRepository.save(new Area(UUID.randomUUID(), foreignGoal.getId(), "X", null, 1));
		String payload = """
				{"title":"Hijack","areaId":"%s"}
				""".formatted(foreignArea.getId());

		mockMvc.perform(post("/api/v1/tasks")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content(payload))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.code").value("task_not_found"));
	}

	@Test
	void createTaskRejectsMinimumExceedingEstimated() throws Exception {
		String payload = """
				{"title":"Bad","estimatedMinutes":20,"minimumMinutes":60}
				""";

		mockMvc.perform(post("/api/v1/tasks")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content(payload))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("invalid_task"));
	}

	@Test
	void createTaskRejectsInvertedSchedule() throws Exception {
		String payload = """
				{"title":"Bad","scheduledStart":"2026-09-25T12:00:00Z","scheduledEnd":"2026-09-25T10:00:00Z"}
				""";

		mockMvc.perform(post("/api/v1/tasks")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content(payload))
				.andExpect(status().isBadRequest());
	}

	@Test
	void getOwnTaskAndRejectForeignOne() throws Exception {
		UUID taskId = createTask(user1.getId(), null);

		mockMvc.perform(get("/api/v1/tasks/" + taskId)
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isOk());

		mockMvc.perform(get("/api/v1/tasks/" + taskId)
						.header("Authorization", "Bearer " + token2))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.code").value("task_not_found"));
	}

	@Test
	void listTasksSupportsStatusAndAreaFilters() throws Exception {
		createTask(user1.getId(), area1.getId());
		createTask(user1.getId(), null);
		UUID otherTaskId = createTask(user2.getId(), null);
		taskRepository.save(taskRepository.findById(otherTaskId).orElseThrow());

		mockMvc.perform(get("/api/v1/tasks")
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(2));

		mockMvc.perform(get("/api/v1/tasks?areaId=" + area1.getId())
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(1));

		mockMvc.perform(get("/api/v1/tasks?status=TODO")
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(2));
	}

	@Test
	void completingTaskSetsCompletedAtAndReopenClearsIt() throws Exception {
		UUID taskId = createTask(user1.getId(), area1.getId());

		mockMvc.perform(patch("/api/v1/tasks/" + taskId)
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"status\":\"COMPLETED\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("COMPLETED"))
				.andExpect(jsonPath("$.completedAt").exists());
		assertNotNull(taskRepository.findById(taskId).orElseThrow().getCompletedAt());

		mockMvc.perform(patch("/api/v1/tasks/" + taskId)
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"status\":\"IN_PROGRESS\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("IN_PROGRESS"));
		assertNull(taskRepository.findById(taskId).orElseThrow().getCompletedAt());
	}

	@Test
	void updateTaskRejectsForeignOne() throws Exception {
		UUID taskId = createTask(user2.getId(), null);

		mockMvc.perform(patch("/api/v1/tasks/" + taskId)
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"title\":\"Hacked\"}"))
				.andExpect(status().isNotFound());
	}

	@Test
	void deleteArchivesByDefaultAndHardDeletes() throws Exception {
		UUID taskId = createTask(user1.getId(), area1.getId());

		mockMvc.perform(delete("/api/v1/tasks/" + taskId)
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isNoContent());

		mockMvc.perform(get("/api/v1/tasks/" + taskId)
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("ARCHIVED"));

		mockMvc.perform(delete("/api/v1/tasks/" + taskId + "?hard=true")
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isNoContent());

		mockMvc.perform(get("/api/v1/tasks/" + taskId)
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isNotFound());
	}

	@Test
	void responseDeserializesToTaskResponse() throws Exception {		String body = mockMvc.perform(post("/api/v1/tasks")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"title\":\"DTO check\"}"))
				.andExpect(status().isCreated())
				.andReturn()
				.getResponse()
				.getContentAsString();

		TaskResponse response = objectMapper.readValue(body, TaskResponse.class);

		assertEquals("DTO check", response.title());
		assertEquals(TaskStatus.TODO, response.status());
		assertTrue(response.createdAt().isBefore(Instant.now().plusSeconds(5)));
	}

	@Test
	void skipTaskWithReason() throws Exception {
		UUID taskId = createTask(user1.getId(), area1.getId());

		mockMvc.perform(patch("/api/v1/tasks/" + taskId)
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"status\":\"SKIPPED\",\"skipReason\":\"NO_TIME\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("SKIPPED"))
				.andExpect(jsonPath("$.skipReason").value("NO_TIME"));
	}

	@Test
	void skipTaskWithoutReason() throws Exception {
		UUID taskId = createTask(user1.getId(), area1.getId());

		mockMvc.perform(patch("/api/v1/tasks/" + taskId)
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"status\":\"SKIPPED\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("SKIPPED"))
				.andExpect(jsonPath("$.skipReason", org.hamcrest.Matchers.nullValue()));
	}

	@Test
	void reopenSkippedTaskClearsReason() throws Exception {
		UUID taskId = createTask(user1.getId(), area1.getId());
		mockMvc.perform(patch("/api/v1/tasks/" + taskId)
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"status\":\"SKIPPED\",\"skipReason\":\"TIRED\"}"))
				.andExpect(status().isOk());

		mockMvc.perform(patch("/api/v1/tasks/" + taskId)
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"status\":\"TODO\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("TODO"))
				.andExpect(jsonPath("$.skipReason", org.hamcrest.Matchers.nullValue()));
	}

	@Test
	void reasonOfSkippedTaskCanBeUpdated() throws Exception {
		UUID taskId = createTask(user1.getId(), area1.getId());
		mockMvc.perform(patch("/api/v1/tasks/" + taskId)
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"status\":\"SKIPPED\",\"skipReason\":\"NO_TIME\"}"))
				.andExpect(status().isOk());

		mockMvc.perform(patch("/api/v1/tasks/" + taskId)
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"skipReason\":\"FORGOT\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("SKIPPED"))
				.andExpect(jsonPath("$.skipReason").value("FORGOT"));
	}

	@Test
	void invalidSkipReasonIsRejected() throws Exception {
		UUID taskId = createTask(user1.getId(), area1.getId());

		mockMvc.perform(patch("/api/v1/tasks/" + taskId)
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"status\":\"SKIPPED\",\"skipReason\":\"LAZY\"}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("invalid_request"));
	}

	@Test
	void listSkipReasons() throws Exception {
		mockMvc.perform(get("/api/v1/skip-reasons")
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(7))
				.andExpect(jsonPath("$[0].code").value("NO_TIME"))
				.andExpect(jsonPath("$[0].label").value("No time"));
	}

	@Test
	void listSkipReasonsRequiresAuth() throws Exception {
		mockMvc.perform(get("/api/v1/skip-reasons"))
				.andExpect(status().isUnauthorized());
	}

	private UUID createTask(UUID userId, UUID areaId) {
		return taskRepository.save(new Task(
				UUID.randomUUID(),
				userId,
				areaId,
				"Task " + UUID.randomUUID(),
				null,
				TaskType.DEEP_WORK,
				30,
				10,
				null,
				null,
				TaskPriority.MEDIUM)).getId();
	}
}
