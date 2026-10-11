package com.sikich.pps.progress;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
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
import com.sikich.pps.planning.task.Task;
import com.sikich.pps.planning.task.TaskPriority;
import com.sikich.pps.planning.task.TaskRepository;
import com.sikich.pps.planning.task.TaskType;
import com.sikich.pps.shared.security.JwtTokenService;
import com.sikich.pps.support.AbstractIntegrationTest;
import com.sikich.pps.tracking.habit.FrequencyType;
import com.sikich.pps.tracking.habit.Habit;
import com.sikich.pps.tracking.habit.MeasurementType;
import com.sikich.pps.tracking.habit.TargetUnit;
import com.sikich.pps.tracking.worksession.TrackingMethod;
import com.sikich.pps.tracking.worksession.WorkSession;
import com.sikich.pps.tracking.worksession.WorkSessionRepository;

@AutoConfigureMockMvc
@Transactional
class DashboardApiTest extends AbstractIntegrationTest {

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
	private com.sikich.pps.tracking.habit.HabitRepository habitRepository;

	@Autowired
	private com.sikich.pps.tracking.habit.HabitEntryRepository habitEntryRepository;

	@Autowired
	private JwtTokenService jwtTokenService;

	private User user;
	private String token;

	@BeforeEach
	void setupData() {
		user = userRepository.save(new User(
				UUID.randomUUID(),
				"dashboard-" + UUID.randomUUID() + "@example.com",
				"hash",
				"Europe/Prague",
				"ru"));
		token = jwtTokenService.createAccessToken(user);
	}

	@Test
	void unauthenticatedRequestIsRejected() throws Exception {
		mockMvc.perform(get("/api/v1/dashboard/today"))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void todayContainsMomentumStreakAndCapacity() throws Exception {
		completeSessionOn(LocalDate.now(ZONE), 120);

		mockMvc.perform(get("/api/v1/dashboard/today")
						.header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.date").value(LocalDate.now(ZONE).toString()))
				.andExpect(jsonPath("$.momentum.score").exists())
				.andExpect(jsonPath("$.momentum.streak").value(1))
				.andExpect(jsonPath("$.momentum.trend7d").exists())
				.andExpect(jsonPath("$.capacity.level").value("UNKNOWN"));
	}

	@Test
	void weekChangeComputedFromWeekAgoSnapshot() throws Exception {
		LocalDate today = LocalDate.now(ZONE);
		completeSessionOn(today.minusDays(7), 60);
		completeSessionOn(today, 120);

		mockMvc.perform(get("/api/v1/dashboard/today")
						.header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.momentum.weekChange").value(12));
	}

	@Test
	void todayTasksFilteredByScheduleAndStatus() throws Exception {
		LocalDate today = LocalDate.now(ZONE);
		createTask("Today", today.atTime(10, 0).atZone(ZONE).toInstant(), null);
		createTask("Tomorrow", today.plusDays(1).atTime(10, 0).atZone(ZONE).toInstant(), null);
		Task done = createTask("Done", today.atTime(9, 0).atZone(ZONE).toInstant(), null);
		done.complete();
		taskRepository.saveAndFlush(done);
		Task inProgress = createTask("Ongoing", null, null);
		inProgress.markInProgress();
		taskRepository.saveAndFlush(inProgress);
		createTask("Anytime open", null, null);

		mockMvc.perform(get("/api/v1/dashboard/today")
						.header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.todayTasks.length()").value(4))
				.andExpect(jsonPath("$.todayTasks[?(@.title == 'Anytime open')]").exists())
				.andExpect(jsonPath("$.todayTasks[?(@.title == 'Done')]").exists())
				.andExpect(jsonPath("$.todayTasks[?(@.title == 'Tomorrow')]").doesNotExist());
	}

	@Test
	void activeSessionExposedWhenRunning() throws Exception {
		mockMvc.perform(post("/api/v1/work-sessions")
						.header("Authorization", "Bearer " + token)
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"title":"Dashboard focus","mode":"POMODORO","plannedMinutes":50,
								 "focusMinutes":25,"shortBreakMinutes":5,"longBreakMinutes":15,
								 "cyclesBeforeLongBreak":4}
								"""))
				.andExpect(status().isCreated());

		mockMvc.perform(get("/api/v1/dashboard/today")
						.header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.activeSession").exists())
				.andExpect(jsonPath("$.activeSession.startedAt").exists())
				.andExpect(jsonPath("$.activeSession.title").value("Dashboard focus"))
				.andExpect(jsonPath("$.activeSession.focusMode").value("POMODORO"))
				.andExpect(jsonPath("$.activeSession.currentPhase").value("FOCUS"))
				.andExpect(jsonPath("$.activeSession.focusMinutes").value(25))
				.andExpect(jsonPath("$.activeSession.pausedAt", org.hamcrest.Matchers.nullValue()));
	}

	@Test
	void countHabitTodayValueUsesCountsNotMinutes() throws Exception {
		Habit habit = habitRepository.save(new Habit(
				UUID.randomUUID(), user.getId(), null, "LeetCode", null,
				MeasurementType.COUNT, FrequencyType.DAILY, null,
				2, 1, TargetUnit.TASKS, null, null, null));
		completeHabitSession(habit.getId(), 45);
		completeHabitSession(habit.getId(), 35);

		mockMvc.perform(get("/api/v1/dashboard/today")
						.header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.todayHabits[0].title").value("LeetCode"))
				.andExpect(jsonPath("$.todayHabits[0].measurementType").value("COUNT"))
				.andExpect(jsonPath("$.todayHabits[0].todayValue").value(2));
	}

	@Test
	void booleanHabitTodayValueIsOneWhenDone() throws Exception {
		Habit habit = habitRepository.save(new Habit(
				UUID.randomUUID(), user.getId(), null, "Creatine", null,
				MeasurementType.BOOLEAN, FrequencyType.DAILY, null,
				null, null, null, null, null, null));
		completeHabitSession(habit.getId(), 30);

		mockMvc.perform(get("/api/v1/dashboard/today")
						.header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.todayHabits[0].measurementType").value("BOOLEAN"))
				.andExpect(jsonPath("$.todayHabits[0].todayValue").value(0));

		habitEntryRepository.save(new com.sikich.pps.tracking.habit.HabitEntry(
				UUID.randomUUID(), habit.getId(), user.getId(), LocalDate.now(ZONE),
				com.sikich.pps.tracking.habit.HabitEntryStatus.DONE, null, null, null));

		mockMvc.perform(get("/api/v1/dashboard/today")
						.header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.todayHabits[0].todayValue").value(1))
				.andExpect(jsonPath("$.todayHabits[0].entryStatus").value("DONE"));
	}

	@Test
	void noActiveSessionIsNull() throws Exception {
		mockMvc.perform(get("/api/v1/dashboard/today")
						.header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.activeSession", org.hamcrest.Matchers.nullValue()));
	}

	private void completeSessionOn(LocalDate date, int minutes) {
		var start = date.atTime(10, 0).atZone(ZONE).toInstant();
		WorkSession session = new WorkSession(
				UUID.randomUUID(), user.getId(), null, start, TrackingMethod.TIMER);
		session.complete(start.plus(minutes, ChronoUnit.MINUTES), null);
		workSessionRepository.saveAndFlush(session);
	}

	private void completeHabitSession(UUID habitId, int minutes) {
		var start = LocalDate.now(ZONE).atTime(11, 0).atZone(ZONE).toInstant();
		WorkSession session = new WorkSession(
				UUID.randomUUID(), user.getId(), null, habitId, start, TrackingMethod.TIMER);
		session.complete(start.plus(minutes, ChronoUnit.MINUTES), null);
		workSessionRepository.saveAndFlush(session);
	}

	private Task createTask(String title, java.time.Instant scheduledStart, java.time.Instant scheduledEnd) {
		return taskRepository.save(new Task(
				UUID.randomUUID(), user.getId(), null, title, null,
				TaskType.DEEP_WORK, 30, null, scheduledStart, scheduledEnd, TaskPriority.MEDIUM));
	}
}
