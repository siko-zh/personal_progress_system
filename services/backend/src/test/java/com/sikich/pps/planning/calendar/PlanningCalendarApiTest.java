package com.sikich.pps.planning.calendar;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalTime;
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
import com.sikich.pps.planning.availability.AvailabilityKind;
import com.sikich.pps.planning.availability.AvailabilityRule;
import com.sikich.pps.planning.availability.AvailabilityRuleRepository;
import com.sikich.pps.planning.availability.AvailabilitySource;
import com.sikich.pps.planning.availability.FixedCommitment;
import com.sikich.pps.planning.availability.FixedCommitmentRepository;
import com.sikich.pps.planning.task.TaskRepository;
import com.sikich.pps.shared.security.JwtTokenService;
import com.sikich.pps.support.AbstractIntegrationTest;
import com.sikich.pps.tracking.habit.FrequencyType;
import com.sikich.pps.tracking.habit.Habit;
import com.sikich.pps.tracking.habit.HabitRepository;
import com.sikich.pps.tracking.habit.MeasurementType;
import com.sikich.pps.tracking.habit.TargetUnit;

@AutoConfigureMockMvc
@Transactional
class PlanningCalendarApiTest extends AbstractIntegrationTest {

	@Autowired MockMvc mockMvc;
	@Autowired UserRepository userRepository;
	@Autowired HabitRepository habitRepository;
	@Autowired AvailabilityRuleRepository ruleRepository;
	@Autowired FixedCommitmentRepository commitmentRepository;
	@Autowired TaskRepository taskRepository;
	@Autowired JwtTokenService jwtTokenService;

	private User user;
	private String token;
	private Habit habit;

	@BeforeEach
	void setup() {
		user = userRepository.save(new User(UUID.randomUUID(), "calendar-" + UUID.randomUUID()
				+ "@example.com", "hash", "Asia/Almaty", "en"));
		token = jwtTokenService.createAccessToken(user);
		habit = habitRepository.save(new Habit(UUID.randomUUID(), user.getId(), null, "Spring Boot", null,
				MeasurementType.TIME, FrequencyType.DAILY, "{}", 60, 20, TargetUnit.MINUTES,
				null, null, null));
		ruleRepository.save(new AvailabilityRule(UUID.randomUUID(), user.getId(), 1,
				LocalTime.of(8, 0), LocalTime.of(18, 0), AvailabilityKind.AVAILABLE,
				AvailabilitySource.MANUAL));
		commitmentRepository.save(new FixedCommitment(UUID.randomUUID(), user.getId(), "University",
				null, 1, LocalTime.of(9, 0), LocalTime.of(12, 0), AvailabilitySource.MANUAL));
	}

	@Test
	void calendarExposesFixedFreeAndUnscheduledWork() throws Exception {
		mockMvc.perform(get("/api/v1/planning/calendar?from=2026-09-28&to=2026-09-28")
					.header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.timezone").value("Asia/Almaty"))
				.andExpect(jsonPath("$.days[0].fixedCommitments[0].title").value("University"))
				.andExpect(jsonPath("$.days[0].freeWindows.length()").value(2))
				.andExpect(jsonPath("$.unscheduledHabits[0].id").value(habit.getId().toString()));
	}

	@Test
	void scheduleMoveUnscheduleAndConflictValidation() throws Exception {
		String payload = """
				{"habitId":"%s","date":"2026-09-28","startTime":"13:00",
				 "endTime":"14:00","targetVersion":"NORMAL"}
				""".formatted(habit.getId());
		String taskId = com.jayway.jsonpath.JsonPath.read(mockMvc.perform(post("/api/v1/planning/schedule")
					.header("Authorization", "Bearer " + token)
					.contentType(MediaType.APPLICATION_JSON).content(payload))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.habitId").value(habit.getId().toString()))
				.andExpect(jsonPath("$.scheduleSource").value("MANUAL"))
				.andReturn().getResponse().getContentAsString(), "$.id");

		mockMvc.perform(post("/api/v1/planning/tasks/" + taskId + "/unschedule")
					.header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.scheduledStart").doesNotExist());

		mockMvc.perform(post("/api/v1/planning/schedule")
					.header("Authorization", "Bearer " + token)
					.contentType(MediaType.APPLICATION_JSON)
					.content(payload.replace("13:00", "10:00").replace("14:00", "11:00")))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("invalid_task"));
	}

	@Test
	void scheduleRequiresAuthentication() throws Exception {
		mockMvc.perform(get("/api/v1/planning/calendar?from=2026-09-28&to=2026-09-28"))
				.andExpect(status().isUnauthorized());
	}
}
