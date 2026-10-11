package com.sikich.pps.tracking.worksession;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.identity.user.User;
import com.sikich.pps.identity.user.UserRepository;
import com.sikich.pps.planning.task.Task;
import com.sikich.pps.planning.task.TaskPriority;
import com.sikich.pps.planning.task.TaskRepository;
import com.sikich.pps.planning.task.TaskType;
import com.sikich.pps.tracking.habit.FrequencyType;
import com.sikich.pps.tracking.habit.Habit;
import com.sikich.pps.tracking.habit.HabitRepository;
import com.sikich.pps.tracking.habit.MeasurementType;
import com.sikich.pps.tracking.habit.TargetUnit;
import com.sikich.pps.shared.security.JwtTokenService;
import com.sikich.pps.support.AbstractIntegrationTest;

@AutoConfigureMockMvc
@Transactional
class WorkSessionApiTest extends AbstractIntegrationTest {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private TaskRepository taskRepository;

	@Autowired
	private HabitRepository habitRepository;

	@Autowired
	private JwtTokenService jwtTokenService;

	@Autowired
	private WorkSessionRepository workSessionRepository;

	@Autowired
	private JdbcTemplate jdbcTemplate;

	@Autowired
	private tools.jackson.databind.ObjectMapper objectMapper;

	@Autowired
	private jakarta.persistence.EntityManager entityManager;

	private User user1;
	private User user2;
	private String token1;
	private String token2;
	private Task task1;

	@BeforeEach
	void setupData() {
		user1 = createUser();
		user2 = createUser();
		token1 = jwtTokenService.createAccessToken(user1);
		token2 = jwtTokenService.createAccessToken(user2);
		task1 = taskRepository.save(new Task(
				UUID.randomUUID(), user1.getId(), null, "Kafka consumer", null,
				TaskType.DEEP_WORK, 90, 20, null, null, TaskPriority.HIGH));
	}

	@Test
	void unauthenticatedRequestIsRejected() throws Exception {
		mockMvc.perform(post("/api/v1/work-sessions")
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"taskId\":null}"))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void startSessionCreatesRunningTimer() throws Exception {
		mockMvc.perform(post("/api/v1/work-sessions")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"taskId\":\"%s\"}".formatted(task1.getId())))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.id").isNotEmpty())
				.andExpect(jsonPath("$.userId").value(user1.getId().toString()))
				.andExpect(jsonPath("$.taskId").value(task1.getId().toString()))
				.andExpect(jsonPath("$.status").value("RUNNING"))
				.andExpect(jsonPath("$.trackingMethod").value("TIMER"))
				.andExpect(jsonPath("$.startedAt").exists());
	}

	@Test
	void startPomodoroPersistsConfigurationAndTitle() throws Exception {
		String payload = """
				{"title":"Spring Security","mode":"POMODORO","plannedMinutes":90,
				 "focusMinutes":30,"shortBreakMinutes":7,"longBreakMinutes":20,
				 "cyclesBeforeLongBreak":3}
				""";

		mockMvc.perform(post("/api/v1/work-sessions")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content(payload))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.title").value("Spring Security"))
				.andExpect(jsonPath("$.focusMode").value("POMODORO"))
				.andExpect(jsonPath("$.plannedMinutes").value(90))
				.andExpect(jsonPath("$.focusMinutes").value(30))
				.andExpect(jsonPath("$.shortBreakMinutes").value(7))
				.andExpect(jsonPath("$.longBreakMinutes").value(20))
				.andExpect(jsonPath("$.cyclesBeforeLongBreak").value(3))
				.andExpect(jsonPath("$.currentPhase").value("FOCUS"))
				.andExpect(jsonPath("$.completedFocusCycles").value(0));
	}

	@Test
	void linkedTaskProvidesDefaultTitleAndPlannedDuration() throws Exception {
		mockMvc.perform(post("/api/v1/work-sessions")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"taskId\":\"%s\"}".formatted(task1.getId())))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.title").value("Kafka consumer"))
				.andExpect(jsonPath("$.plannedMinutes").value(90))
				.andExpect(jsonPath("$.focusMode").value("SIMPLE"));
	}

	@Test
	void pomodoroCanPauseResumeAndAdvancePhases() throws Exception {
		UUID sessionId = startPomodoro();

		mockMvc.perform(post("/api/v1/work-sessions/" + sessionId + "/pause")
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.pausedAt").exists());

		mockMvc.perform(post("/api/v1/work-sessions/" + sessionId + "/resume")
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.pausedAt", org.hamcrest.Matchers.nullValue()));

		mockMvc.perform(post("/api/v1/work-sessions/" + sessionId + "/next-phase")
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.currentPhase").value("SHORT_BREAK"))
				.andExpect(jsonPath("$.completedFocusCycles").value(1));

		mockMvc.perform(post("/api/v1/work-sessions/" + sessionId + "/next-phase")
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.currentPhase").value("FOCUS"));
	}

	@Test
	void pomodoroCompletionCountsFocusButNotBreakTime() throws Exception {
		UUID sessionId = startPomodoro();
		backdatePhase(sessionId, 25);

		mockMvc.perform(post("/api/v1/work-sessions/" + sessionId + "/next-phase")
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.currentPhase").value("SHORT_BREAK"));
		backdatePhase(sessionId, 5);

		mockMvc.perform(post("/api/v1/work-sessions/" + sessionId + "/complete")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.durationMinutes").value(25))
				.andExpect(jsonPath("$.completedFocusCycles").value(1));
	}

	@Test
	void startSessionWithoutTask() throws Exception {
		mockMvc.perform(post("/api/v1/work-sessions")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{}"))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.taskId", org.hamcrest.Matchers.nullValue()));
	}

	@Test
	void startSessionWithoutBody() throws Exception {
		mockMvc.perform(post("/api/v1/work-sessions")
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.status").value("RUNNING"));
	}

	@Test
	void secondStartWhileRunningIsRejected() throws Exception {
		mockMvc.perform(post("/api/v1/work-sessions")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"taskId\":\"%s\"}".formatted(task1.getId())))
				.andExpect(status().isCreated());

		mockMvc.perform(post("/api/v1/work-sessions")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{}"))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.code").value("session_already_active"));
	}

	@Test
	void otherUserCanStartOwnSession() throws Exception {
		mockMvc.perform(post("/api/v1/work-sessions")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{}"))
				.andExpect(status().isCreated());

		mockMvc.perform(post("/api/v1/work-sessions")
						.header("Authorization", "Bearer " + token2)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{}"))
				.andExpect(status().isCreated());
	}

	@Test
	void startSessionWithForeignTaskIsRejected() throws Exception {
		Task foreignTask = taskRepository.save(new Task(
				UUID.randomUUID(), user2.getId(), null, "Other", null,
				TaskType.DEEP_WORK, 30, 10, null, null, TaskPriority.MEDIUM));

		mockMvc.perform(post("/api/v1/work-sessions")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"taskId\":\"%s\"}".formatted(foreignTask.getId())))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.code").value("task_not_found"));
	}

	@Test
	void startSessionWithHabitLinksIt() throws Exception {
		Habit habit = habitRepository.save(new Habit(
				UUID.randomUUID(), user1.getId(), null, "Study Java", null,
				MeasurementType.TIME, FrequencyType.DAILY, null,
				60, 20, TargetUnit.MINUTES, null, null, null));

		mockMvc.perform(post("/api/v1/work-sessions")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"habitId\":\"%s\"}".formatted(habit.getId())))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.habitId").value(habit.getId().toString()))
				.andExpect(jsonPath("$.taskId", org.hamcrest.Matchers.nullValue()))
				.andExpect(jsonPath("$.status").value("RUNNING"));
	}

	@Test
	void startSessionWithForeignHabitIsRejected() throws Exception {
		Habit foreignHabit = habitRepository.save(new Habit(
				UUID.randomUUID(), user2.getId(), null, "Other", null,
				MeasurementType.TIME, FrequencyType.DAILY, null,
				60, 20, TargetUnit.MINUTES, null, null, null));

		mockMvc.perform(post("/api/v1/work-sessions")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"habitId\":\"%s\"}".formatted(foreignHabit.getId())))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.code").value("habit_not_found"));
	}

	private User createUser() {
		return userRepository.save(new User(
				UUID.randomUUID(),
				"session-api-" + UUID.randomUUID() + "@example.com",
				"hash",
				"Europe/Prague",
				"ru"));
	}

	@Test
	void completeRunningSessionComputesDurationOnServer() throws Exception {
		UUID sessionId = startSession(token1, task1.getId());
		backdateStart(sessionId, 90);

		mockMvc.perform(post("/api/v1/work-sessions/" + sessionId + "/complete")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"resultNote\":\"Kafka consumer implemented\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("COMPLETED"))
				.andExpect(jsonPath("$.durationMinutes").value(90))
				.andExpect(jsonPath("$.endedAt").exists())
				.andExpect(jsonPath("$.resultNote").value("Kafka consumer implemented"));
	}

	@Test
	void completeWithoutNoteIsAllowed() throws Exception {
		UUID sessionId = startSession(token1, task1.getId());

		mockMvc.perform(post("/api/v1/work-sessions/" + sessionId + "/complete")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("COMPLETED"));
	}

	@Test
	void completeWithTaskFlagCompletesLinkedTask() throws Exception {
		UUID sessionId = startSession(token1, task1.getId());
		backdateStart(sessionId, 30);

		mockMvc.perform(post("/api/v1/work-sessions/" + sessionId + "/complete")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"completeTask\":true}"))
				.andExpect(status().isOk());

		Task task = taskRepository.findById(task1.getId()).orElseThrow();
		assertEquals(com.sikich.pps.planning.task.TaskStatus.COMPLETED, task.getStatus());
		assertNotNull(task.getCompletedAt());
	}

	@Test
	void completeWithoutFlagKeepsTaskOpen() throws Exception {
		UUID sessionId = startSession(token1, task1.getId());

		mockMvc.perform(post("/api/v1/work-sessions/" + sessionId + "/complete")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{}"))
				.andExpect(status().isOk());

		Task task = taskRepository.findById(task1.getId()).orElseThrow();
		assertEquals(com.sikich.pps.planning.task.TaskStatus.TODO, task.getStatus());
		assertNull(task.getCompletedAt());
	}

	@Test
	void completeForeignSessionIsRejected() throws Exception {
		UUID sessionId = startSession(token1, task1.getId());

		mockMvc.perform(post("/api/v1/work-sessions/" + sessionId + "/complete")
						.header("Authorization", "Bearer " + token2)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{}"))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.code").value("session_not_found"));
	}

	@Test
	void completeTwiceIsRejected() throws Exception {
		UUID sessionId = startSession(token1, task1.getId());

		mockMvc.perform(post("/api/v1/work-sessions/" + sessionId + "/complete")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{}"))
				.andExpect(status().isOk());

		mockMvc.perform(post("/api/v1/work-sessions/" + sessionId + "/complete")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{}"))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.code").value("session_not_active"));
	}

	@Test
	void abandonRunningSessionFreesTimerSlot() throws Exception {
		UUID sessionId = startSession(token1, task1.getId());

		mockMvc.perform(post("/api/v1/work-sessions/" + sessionId + "/abandon")
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isNoContent());

		mockMvc.perform(post("/api/v1/work-sessions")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{}"))
				.andExpect(status().isCreated());
	}

	@Test
	void abandonForeignSessionIsRejected() throws Exception {
		UUID sessionId = startSession(token1, task1.getId());

		mockMvc.perform(post("/api/v1/work-sessions/" + sessionId + "/abandon")
						.header("Authorization", "Bearer " + token2))
				.andExpect(status().isNotFound());
	}

	@Test
	void unauthenticatedCompleteIsRejected() throws Exception {
		UUID sessionId = startSession(token1, task1.getId());

		mockMvc.perform(post("/api/v1/work-sessions/" + sessionId + "/complete")
						.contentType(MediaType.APPLICATION_JSON)
						.content("{}"))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void createManualSessionWithExplicitStart() throws Exception {
		String payload = """
				{"taskId":"%s","startedAt":"2026-09-21T10:00:00Z",
				 "durationMinutes":60,"resultNote":"Java study"}
				""".formatted(task1.getId());

		String body = mockMvc.perform(post("/api/v1/work-sessions/manual")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content(payload))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.status").value("COMPLETED"))
				.andExpect(jsonPath("$.trackingMethod").value("MANUAL"))
				.andExpect(jsonPath("$.durationMinutes").value(60))
				.andExpect(jsonPath("$.taskId").value(task1.getId().toString()))
				.andExpect(jsonPath("$.resultNote").value("Java study"))
				.andReturn()
				.getResponse()
				.getContentAsString();

		UUID sessionId = UUID.fromString(objectMapper.readTree(body).get("id").asText());
		WorkSession session = workSessionRepository.findById(sessionId).orElseThrow();

		assertEquals(Instant.parse("2026-09-21T10:00:00Z"), session.getStartedAt());
		assertEquals(Instant.parse("2026-09-21T11:00:00Z"), session.getEndedAt());
	}

	@Test
	void createManualSessionDefaultsStartToNow() throws Exception {
		String body = mockMvc.perform(post("/api/v1/work-sessions/manual")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"durationMinutes\":45}"))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.durationMinutes").value(45))
				.andReturn()
				.getResponse()
				.getContentAsString();

		UUID sessionId = UUID.fromString(objectMapper.readTree(body).get("id").asText());
		WorkSession session = workSessionRepository.findById(sessionId).orElseThrow();

		assertTrue(Duration.between(session.getEndedAt(), Instant.now()).abs().toMinutes() < 2);
		assertEquals(session.getStartedAt().plus(45, ChronoUnit.MINUTES), session.getEndedAt());
	}

	@Test
	void manualSessionRejectsInvalidDuration() throws Exception {
		mockMvc.perform(post("/api/v1/work-sessions/manual")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"durationMinutes\":0}"))
				.andExpect(status().isBadRequest());

		mockMvc.perform(post("/api/v1/work-sessions/manual")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"durationMinutes\":2000}"))
				.andExpect(status().isBadRequest());

		mockMvc.perform(post("/api/v1/work-sessions/manual")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{}"))
				.andExpect(status().isBadRequest());
	}

	@Test
	void manualSessionRejectsFutureStart() throws Exception {
		String future = Instant.now().plus(1, ChronoUnit.HOURS).toString();
		String payload = """
				{"startedAt":"%s","durationMinutes":30}
				""".formatted(future);

		mockMvc.perform(post("/api/v1/work-sessions/manual")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content(payload))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("invalid_session"));
	}

	@Test
	void manualSessionWithForeignTaskIsRejected() throws Exception {
		Task foreignTask = taskRepository.save(new Task(
				UUID.randomUUID(), user2.getId(), null, "Other", null,
				TaskType.DEEP_WORK, 30, 10, null, null, TaskPriority.MEDIUM));
		String payload = """
				{"taskId":"%s","durationMinutes":30}
				""".formatted(foreignTask.getId());

		mockMvc.perform(post("/api/v1/work-sessions/manual")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content(payload))
				.andExpect(status().isNotFound());
	}

	@Test
	void manualSessionWithHabitLinksIt() throws Exception {
		Habit habit = habitRepository.save(new Habit(
				UUID.randomUUID(), user1.getId(), null, "Study Java", null,
				MeasurementType.TIME, FrequencyType.DAILY, null,
				60, 20, TargetUnit.MINUTES, null, null, null));
		String payload = """
				{"habitId":"%s","durationMinutes":30}
				""".formatted(habit.getId());

		mockMvc.perform(post("/api/v1/work-sessions/manual")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content(payload))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.habitId").value(habit.getId().toString()))
				.andExpect(jsonPath("$.trackingMethod").value("MANUAL"));
	}

	@Test
	void manualSessionWithForeignHabitIsRejected() throws Exception {
		Habit foreignHabit = habitRepository.save(new Habit(
				UUID.randomUUID(), user2.getId(), null, "Other", null,
				MeasurementType.TIME, FrequencyType.DAILY, null,
				60, 20, TargetUnit.MINUTES, null, null, null));
		String payload = """
				{"habitId":"%s","durationMinutes":30}
				""".formatted(foreignHabit.getId());

		mockMvc.perform(post("/api/v1/work-sessions/manual")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content(payload))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.code").value("habit_not_found"));
	}

	@Test
	void manualSessionWorksWhileTimerIsActive() throws Exception {
		startSession(token1, task1.getId());

		mockMvc.perform(post("/api/v1/work-sessions/manual")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"durationMinutes\":20}"))
				.andExpect(status().isCreated());
	}

	@Test
	void unauthenticatedManualIsRejected() throws Exception {
		mockMvc.perform(post("/api/v1/work-sessions/manual")
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"durationMinutes\":20}"))
				.andExpect(status().isUnauthorized());
	}

	private UUID startSession(String token, UUID taskId) throws Exception {		String content = taskId == null ? "{}" : "{\"taskId\":\"%s\"}".formatted(taskId);
		String body = mockMvc.perform(post("/api/v1/work-sessions")
						.header("Authorization", "Bearer " + token)
						.contentType(MediaType.APPLICATION_JSON)
						.content(content))
				.andExpect(status().isCreated())
				.andReturn()
				.getResponse()
				.getContentAsString();
		return UUID.fromString(objectMapper.readTree(body).get("id").asText());
	}

	private UUID startPomodoro() throws Exception {
		String body = mockMvc.perform(post("/api/v1/work-sessions")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"mode\":\"POMODORO\"}"))
				.andExpect(status().isCreated())
				.andReturn()
				.getResponse()
				.getContentAsString();
		return UUID.fromString(objectMapper.readTree(body).get("id").asText());
	}

	private void backdateStart(UUID sessionId, int minutesAgo) {
		entityManager.flush();
		jdbcTemplate.update(
				"update work_sessions set started_at = ?, phase_started_at = ? where id = ?",
				OffsetDateTime.now().minusMinutes(minutesAgo),
				OffsetDateTime.now().minusMinutes(minutesAgo),
				sessionId);
		entityManager.clear();
	}

	private void backdatePhase(UUID sessionId, int minutesAgo) {
		entityManager.flush();
		jdbcTemplate.update(
				"update work_sessions set phase_started_at = ? where id = ?",
				OffsetDateTime.now().minusMinutes(minutesAgo),
				sessionId);
		entityManager.clear();
	}
}
