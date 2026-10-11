package com.sikich.pps.planning.ai;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.List;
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
import com.sikich.pps.planning.ai.dto.CandidateSlot;
import com.sikich.pps.planning.ai.dto.PlanProposalResponse;
import com.sikich.pps.planning.availability.AvailabilityKind;
import com.sikich.pps.planning.availability.AvailabilityRule;
import com.sikich.pps.planning.availability.AvailabilityRuleRepository;
import com.sikich.pps.planning.availability.AvailabilitySource;
import com.sikich.pps.planning.availability.FixedCommitment;
import com.sikich.pps.planning.availability.FixedCommitmentRepository;
import com.sikich.pps.planning.task.Task;
import com.sikich.pps.planning.task.TaskPriority;
import com.sikich.pps.planning.task.TaskRepository;
import com.sikich.pps.planning.task.TaskType;
import com.sikich.pps.shared.security.JwtTokenService;
import com.sikich.pps.support.AbstractIntegrationTest;
import com.sikich.pps.tracking.habit.FrequencyType;
import com.sikich.pps.tracking.habit.Habit;
import com.sikich.pps.tracking.habit.HabitRepository;
import com.sikich.pps.tracking.habit.MeasurementType;
import com.sikich.pps.tracking.habit.TargetUnit;

import tools.jackson.databind.ObjectMapper;

@AutoConfigureMockMvc
@Transactional
class PlanProposalApiTest extends AbstractIntegrationTest {

	private static final LocalDate MONDAY = LocalDate.of(2026, 9, 21);

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private HabitRepository habitRepository;

	@Autowired
	private AvailabilityRuleRepository ruleRepository;

	@Autowired
	private FixedCommitmentRepository commitmentRepository;

	@Autowired
	private TaskRepository taskRepository;

	@Autowired
	private PlanProposalRepository proposalRepository;

	@Autowired
	private JwtTokenService jwtTokenService;

	@Autowired
	private ObjectMapper objectMapper;

	@Autowired
	private JdbcTemplate jdbcTemplate;

	@Autowired
	private jakarta.persistence.EntityManager entityManager;

	private User user1;
	private User user2;
	private String token1;
	private String token2;
	private Habit habit;

	@BeforeEach
	void setupData() {
		user1 = createUser();
		user2 = createUser();
		token1 = jwtTokenService.createAccessToken(user1);
		token2 = jwtTokenService.createAccessToken(user2);

		habit = habitRepository.save(new Habit(
				UUID.randomUUID(), user1.getId(), null, "Study Java", null,
				MeasurementType.TIME, FrequencyType.TIMES_PER_WEEK, "{\"times\":4}",
				60, 20, TargetUnit.MINUTES, null, null, null));

		ruleRepository.save(new AvailabilityRule(
				UUID.randomUUID(), user1.getId(), 1,
				LocalTime.of(13, 0), LocalTime.of(17, 0),
				AvailabilityKind.AVAILABLE, AvailabilitySource.MANUAL));
		ruleRepository.save(new AvailabilityRule(
				UUID.randomUUID(), user1.getId(), 2,
				LocalTime.of(14, 0), LocalTime.of(15, 0),
				AvailabilityKind.PREFERRED, AvailabilitySource.MANUAL));
		ruleRepository.save(new AvailabilityRule(
				UUID.randomUUID(), user1.getId(), 3,
				LocalTime.of(13, 0), LocalTime.of(17, 0),
				AvailabilityKind.AVAILABLE, AvailabilitySource.MANUAL));
	}

	@Test
	void unauthenticatedRequestIsRejected() throws Exception {
		mockMvc.perform(post("/api/v1/planning/proposals")
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"habitId\":\"%s\"}".formatted(UUID.randomUUID())))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void createProposalGeneratesScoredCandidates() throws Exception {
		String body = mockMvc.perform(post("/api/v1/planning/proposals")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"habitId\":\"%s\",\"weekStart\":\"2026-09-21\"}".formatted(habit.getId())))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.habitId").value(habit.getId().toString()))
				.andExpect(jsonPath("$.status").value("PENDING"))
				.andExpect(jsonPath("$.candidates.length()").value(4))
				.andExpect(jsonPath("$.explanation").exists())
				.andReturn()
				.getResponse()
				.getContentAsString();

		PlanProposalResponse response = objectMapper.readValue(body, PlanProposalResponse.class);
		assertEquals(4, response.candidates().size());
		for (CandidateSlot slot : response.candidates()) {
			assertEquals(60, slot.durationMinutes());
		}
		CandidateSlot tuesday = response.candidates().stream()
				.filter(slot -> slot.date().equals(LocalDate.of(2026, 9, 22)))
				.findFirst()
				.orElseThrow();
		assertEquals(1.0, tuesday.preferenceFit());
	}

	@Test
	void fixedCommitmentsAreExcluded() throws Exception {
		commitmentRepository.save(new FixedCommitment(
				UUID.randomUUID(), user1.getId(), "Lectures",
				LocalDate.of(2026, 9, 21), null,
				LocalTime.of(14, 0), LocalTime.of(15, 0),
				AvailabilitySource.MANUAL));

		String body = mockMvc.perform(post("/api/v1/planning/proposals")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"habitId\":\"%s\",\"weekStart\":\"2026-09-21\"}".formatted(habit.getId())))
				.andExpect(status().isCreated())
				.andReturn()
				.getResponse()
				.getContentAsString();

		PlanProposalResponse response = objectMapper.readValue(body, PlanProposalResponse.class);
		for (CandidateSlot slot : response.candidates()) {
			if (slot.date().equals(LocalDate.of(2026, 9, 21))) {
				boolean overlaps = slot.startTime().isBefore(LocalTime.of(15, 0))
						&& LocalTime.of(14, 0).isBefore(slot.endTime());
				assertEquals(false, overlaps, "Candidate overlaps the fixed commitment: " + slot);
			}
		}
	}

	@Test
	void avoidWindowsAreExcluded() throws Exception {
		ruleRepository.save(new AvailabilityRule(
				UUID.randomUUID(), user1.getId(), 1,
				LocalTime.of(13, 0), LocalTime.of(17, 0),
				AvailabilityKind.AVOID, AvailabilitySource.MANUAL));

		String body = mockMvc.perform(post("/api/v1/planning/proposals")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"habitId\":\"%s\",\"weekStart\":\"2026-09-21\"}".formatted(habit.getId())))
				.andExpect(status().isCreated())
				.andReturn()
				.getResponse()
				.getContentAsString();

		PlanProposalResponse response = objectMapper.readValue(body, PlanProposalResponse.class);
		for (CandidateSlot slot : response.candidates()) {
			assertEquals(false, slot.date().equals(LocalDate.of(2026, 9, 21)),
					"Monday is fully avoided: " + slot);
		}
	}

	@Test
	void scheduledTasksAreExcluded() throws Exception {
		taskRepository.save(new Task(
				UUID.randomUUID(), user1.getId(), null, "Existing", null,
				TaskType.DEEP_WORK, 60, null,
				MONDAY.atTime(13, 0).atZone(ZoneId.of("Europe/Prague")).toInstant(),
				MONDAY.atTime(14, 0).atZone(ZoneId.of("Europe/Prague")).toInstant(),
				TaskPriority.MEDIUM));

		String body = mockMvc.perform(post("/api/v1/planning/proposals")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"habitId\":\"%s\",\"weekStart\":\"2026-09-21\"}".formatted(habit.getId())))
				.andExpect(status().isCreated())
				.andReturn()
				.getResponse()
				.getContentAsString();

		PlanProposalResponse response = objectMapper.readValue(body, PlanProposalResponse.class);
		for (CandidateSlot slot : response.candidates()) {
			if (slot.date().equals(MONDAY)) {
				assertEquals(false, slot.startTime().equals(LocalTime.of(13, 0)),
						"Slot overlaps the scheduled task: " + slot);
			}
		}
	}

	@Test
	void noAvailabilityProducesEmptyProposalWithWarning() throws Exception {
		Habit lonely = habitRepository.save(new Habit(
				UUID.randomUUID(), user2.getId(), null, "Lonely", null,
				MeasurementType.TIME, FrequencyType.DAILY, null,
				60, null, TargetUnit.MINUTES, null, null, null));

		mockMvc.perform(post("/api/v1/planning/proposals")
						.header("Authorization", "Bearer " + token2)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"habitId\":\"%s\",\"weekStart\":\"2026-09-21\"}".formatted(lonely.getId())))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.candidates.length()").value(0))
				.andExpect(jsonPath("$.warnings.length()").value(1));
	}

	@Test
	void minimumTargetIsProposedWhenNormalDoesNotFit() throws Exception {
		Habit constrained = habitRepository.save(new Habit(
				UUID.randomUUID(), user2.getId(), null, "English", null,
				MeasurementType.TIME, FrequencyType.DAILY, null,
				60, 20, TargetUnit.MINUTES, null, null, null));
		ruleRepository.save(new AvailabilityRule(UUID.randomUUID(), user2.getId(), 1,
				LocalTime.of(20, 0), LocalTime.of(20, 25), AvailabilityKind.AVAILABLE,
				AvailabilitySource.MANUAL));

		mockMvc.perform(post("/api/v1/planning/proposals")
					.header("Authorization", "Bearer " + token2)
					.contentType(MediaType.APPLICATION_JSON)
					.content("{\"habitId\":\"%s\",\"weekStart\":\"2026-09-21\",\"horizonDays\":1}"
							.formatted(constrained.getId())))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.candidates.length()").value(1))
				.andExpect(jsonPath("$.candidates[0].durationMinutes").value(20))
				.andExpect(jsonPath("$.warnings[0]").value(org.hamcrest.Matchers.containsString("Minimum")));
	}

	@Test
	void foreignHabitIsRejected() throws Exception {
		mockMvc.perform(post("/api/v1/planning/proposals")
						.header("Authorization", "Bearer " + token2)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"habitId\":\"%s\"}".formatted(habit.getId())))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.code").value("habit_not_found"));
	}

	@Test
	void acceptCreatesScheduledTasks() throws Exception {
		PlanProposalResponse proposal = createProposal(token1);

		List<String> slotIds = proposal.candidates().stream()
				.limit(2)
				.map(slot -> slot.id().toString())
				.toList();

		mockMvc.perform(post("/api/v1/planning/proposals/" + proposal.id() + "/accept")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"slotIds\":[\"%s\"]}".formatted(String.join("\",\"", slotIds))))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("ACCEPTED"));

		var tasks = taskRepository.findAllByUserIdOrderByCreatedAtDesc(user1.getId());
		assertEquals(2, tasks.size());
		assertEquals("Study Java", tasks.get(0).getTitle());
		assertNull(tasks.get(0).getAreaId());
		assertEquals(habit.getId(), tasks.get(0).getHabitId());
		assertEquals(com.sikich.pps.planning.task.ScheduleSource.AI_PROPOSAL,
				tasks.get(0).getScheduleSource());
		assertEquals(60, tasks.get(0).getEstimatedMinutes());
	}

	@Test
	void acceptUsesEditedSlotAfterDeterministicValidation() throws Exception {
		PlanProposalResponse proposal = createProposal(token1);
		String slotId = proposal.candidates().get(0).id().toString();

		mockMvc.perform(post("/api/v1/planning/proposals/" + proposal.id() + "/accept")
					.header("Authorization", "Bearer " + token1)
					.contentType(MediaType.APPLICATION_JSON)
					.content("""
							{"slotIds":["%s"],"slotOverrides":[{
							  "slotId":"%s","date":"2026-09-21",
							  "startTime":"15:00","endTime":"16:00"
							}]}
							""".formatted(slotId, slotId)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("ACCEPTED"));

		Task created = taskRepository.findAllByUserIdOrderByCreatedAtDesc(user1.getId()).getFirst();
		assertEquals(MONDAY.atTime(15, 0),
				created.getScheduledStart().atZone(ZoneId.of("Europe/Prague")).toLocalDateTime());
		assertEquals(MONDAY.atTime(16, 0),
				created.getScheduledEnd().atZone(ZoneId.of("Europe/Prague")).toLocalDateTime());
	}

	@Test
	void acceptRejectsEditedSlotThatConflictsWithFixedCommitment() throws Exception {
		PlanProposalResponse proposal = createProposal(token1);
		String slotId = proposal.candidates().get(0).id().toString();
		commitmentRepository.save(new FixedCommitment(
				UUID.randomUUID(), user1.getId(), "Review",
				MONDAY, null, LocalTime.of(15, 0), LocalTime.of(16, 0),
				AvailabilitySource.MANUAL));

		mockMvc.perform(post("/api/v1/planning/proposals/" + proposal.id() + "/accept")
					.header("Authorization", "Bearer " + token1)
					.contentType(MediaType.APPLICATION_JSON)
					.content("""
							{"slotIds":["%s"],"slotOverrides":[{
							  "slotId":"%s","date":"2026-09-21",
							  "startTime":"15:00","endTime":"16:00"
							}]}
							""".formatted(slotId, slotId)))
				.andExpect(status().isUnprocessableEntity())
				.andExpect(jsonPath("$.code").value("invalid_proposal"));

		assertEquals(0, taskRepository.findAllByUserIdOrderByCreatedAtDesc(user1.getId()).size());
	}

	@Test
	void acceptRevalidatesOriginalSlotAgainstCurrentSchedule() throws Exception {
		PlanProposalResponse proposal = createProposal(token1);
		CandidateSlot slot = proposal.candidates().getFirst();
		ZoneId zone = ZoneId.of("Europe/Prague");
		taskRepository.save(new Task(
				UUID.randomUUID(), user1.getId(), null, "New conflict", null,
				TaskType.DEEP_WORK, slot.durationMinutes(), null,
				slot.date().atTime(slot.startTime()).atZone(zone).toInstant(),
				slot.date().atTime(slot.endTime()).atZone(zone).toInstant(),
				TaskPriority.HIGH));

		mockMvc.perform(post("/api/v1/planning/proposals/" + proposal.id() + "/accept")
					.header("Authorization", "Bearer " + token1)
					.contentType(MediaType.APPLICATION_JSON)
					.content("{\"slotIds\":[\"%s\"]}".formatted(slot.id())))
				.andExpect(status().isUnprocessableEntity())
				.andExpect(jsonPath("$.code").value("invalid_proposal"));
	}

	@Test
	void acceptWithUnknownSlotIsRejected() throws Exception {
		PlanProposalResponse proposal = createProposal(token1);

		mockMvc.perform(post("/api/v1/planning/proposals/" + proposal.id() + "/accept")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"slotIds\":[\"%s\"]}".formatted(UUID.randomUUID())))
				.andExpect(status().isUnprocessableEntity())
				.andExpect(jsonPath("$.code").value("invalid_proposal"));
	}

	@Test
	void doubleAcceptIsRejected() throws Exception {
		PlanProposalResponse proposal = createProposal(token1);
		String slotId = proposal.candidates().get(0).id().toString();

		mockMvc.perform(post("/api/v1/planning/proposals/" + proposal.id() + "/accept")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"slotIds\":[\"%s\"]}".formatted(slotId)))
				.andExpect(status().isOk());

		mockMvc.perform(post("/api/v1/planning/proposals/" + proposal.id() + "/accept")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"slotIds\":[\"%s\"]}".formatted(slotId)))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.code").value("proposal_not_pending"));
	}

	@Test
	void expiredProposalCannotBeAccepted() throws Exception {
		PlanProposalResponse proposal = createProposal(token1);
		String slotId = proposal.candidates().get(0).id().toString();

		entityManager.flush();
		jdbcTemplate.update(
				"update plan_proposals set expires_at = ? where id = ?",
				java.time.OffsetDateTime.now().minusDays(1),
				proposal.id());
		entityManager.clear();

		mockMvc.perform(post("/api/v1/planning/proposals/" + proposal.id() + "/accept")
						.header("Authorization", "Bearer " + token1)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"slotIds\":[\"%s\"]}".formatted(slotId)))
				.andExpect(status().is(410))
				.andExpect(jsonPath("$.code").value("proposal_expired"));

		assertEquals(ProposalStatus.EXPIRED,
				proposalRepository.findById(proposal.id()).orElseThrow().getStatus());
	}

	@Test
	void rejectMarksProposalWithoutMutation() throws Exception {
		PlanProposalResponse proposal = createProposal(token1);

		mockMvc.perform(post("/api/v1/planning/proposals/" + proposal.id() + "/reject")
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("REJECTED"));

		assertEquals(0, taskRepository.findAllByUserIdOrderByCreatedAtDesc(user1.getId()).size());
	}

	@Test
	void listProposalsSupportsStatusFilter() throws Exception {
		PlanProposalResponse proposal = createProposal(token1);

		mockMvc.perform(post("/api/v1/planning/proposals/" + proposal.id() + "/reject")
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isOk());

		mockMvc.perform(get("/api/v1/planning/proposals")
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(1));

		mockMvc.perform(get("/api/v1/planning/proposals?status=PENDING")
						.header("Authorization", "Bearer " + token1))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(0));
	}

	private PlanProposalResponse createProposal(String token) throws Exception {
		String body = mockMvc.perform(post("/api/v1/planning/proposals")
						.header("Authorization", "Bearer " + token)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"habitId\":\"%s\",\"weekStart\":\"2026-09-21\"}".formatted(habit.getId())))
				.andExpect(status().isCreated())
				.andReturn()
				.getResponse()
				.getContentAsString();
		return objectMapper.readValue(body, PlanProposalResponse.class);
	}

	private User createUser() {
		return userRepository.save(new User(
				UUID.randomUUID(),
				"proposal-" + UUID.randomUUID() + "@example.com",
				"hash",
				"Europe/Prague",
				"ru"));
	}
}
