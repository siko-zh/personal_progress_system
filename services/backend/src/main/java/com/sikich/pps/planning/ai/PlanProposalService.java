package com.sikich.pps.planning.ai;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.Duration;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.identity.user.User;
import com.sikich.pps.identity.user.UserRepository;
import com.sikich.pps.planning.ai.dto.AcceptPlanProposalRequest;
import com.sikich.pps.planning.ai.dto.CandidateSlot;
import com.sikich.pps.planning.ai.dto.CreatePlanProposalRequest;
import com.sikich.pps.planning.ai.dto.PlanProposalResponse;
import com.sikich.pps.planning.ai.dto.PlanSlotOverride;
import com.sikich.pps.planning.availability.AvailabilityKind;
import com.sikich.pps.planning.availability.AvailabilityRule;
import com.sikich.pps.planning.availability.AvailabilityRuleRepository;
import com.sikich.pps.planning.availability.FixedCommitment;
import com.sikich.pps.planning.availability.FixedCommitmentRepository;
import com.sikich.pps.planning.calendar.PlanningConstraintEngine;
import com.sikich.pps.planning.calendar.PlanningWindow;
import com.sikich.pps.planning.task.Task;
import com.sikich.pps.planning.task.TaskPriority;
import com.sikich.pps.planning.task.TaskRepository;
import com.sikich.pps.planning.task.ScheduleSource;
import com.sikich.pps.shared.error.UserNotFoundException;
import com.sikich.pps.progress.recovery.RecoveryService;
import com.sikich.pps.tracking.habit.Habit;
import com.sikich.pps.tracking.habit.HabitNotFoundException;
import com.sikich.pps.tracking.habit.HabitRepository;
import com.sikich.pps.tracking.habit.MeasurementType;

import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@Service
@Transactional
public class PlanProposalService {

	private static final int HORIZON_DAYS = 7;
	private static final int DEFAULT_SLOT_MINUTES = 30;
	private static final int DEFAULT_WEEKLY_TIMES = 3;

	private final PlanProposalRepository proposalRepository;
	private final HabitRepository habitRepository;
	private final AvailabilityRuleRepository ruleRepository;
	private final FixedCommitmentRepository commitmentRepository;
	private final TaskRepository taskRepository;
	private final UserRepository userRepository;
	private final ObjectMapper objectMapper;
	private final PlanningConstraintEngine constraintEngine;
	private final RecoveryService recoveryService;

	public PlanProposalService(PlanProposalRepository proposalRepository, HabitRepository habitRepository,
			AvailabilityRuleRepository ruleRepository, FixedCommitmentRepository commitmentRepository,
			TaskRepository taskRepository, UserRepository userRepository, ObjectMapper objectMapper,
			PlanningConstraintEngine constraintEngine, RecoveryService recoveryService) {
		this.proposalRepository = proposalRepository;
		this.habitRepository = habitRepository;
		this.ruleRepository = ruleRepository;
		this.commitmentRepository = commitmentRepository;
		this.taskRepository = taskRepository;
		this.userRepository = userRepository;
		this.objectMapper = objectMapper;
		this.constraintEngine = constraintEngine;
		this.recoveryService = recoveryService;
	}

	public PlanProposalResponse createProposal(UUID userId, CreatePlanProposalRequest request) {
		Habit habit = habitRepository.findByIdAndUserId(request.habitId(), userId)
				.orElseThrow(() -> new HabitNotFoundException(request.habitId()));

		ZoneId zone = userZone(userId);
		LocalDate weekStart = request.weekStart() != null ? request.weekStart() : LocalDate.now(zone);
		int horizonDays = request.horizonDays() != null ? request.horizonDays() : HORIZON_DAYS;
		LocalDate weekEnd = weekStart.plusDays(horizonDays - 1L);

		boolean recovery = recoveryService.status(userId).active();
		int duration = recovery ? minimumDuration(habit) : slotDuration(habit);
		int needed = Math.min(recovery ? Math.min(slotsNeeded(habit), 3) : slotsNeeded(habit), horizonDays);

		List<AvailabilityRule> rules = ruleRepository.findAllByUserIdAndActiveOrderByDayOfWeekAscStartTimeAsc(
				userId, true);
		List<FixedCommitment> commitments = commitmentRepository.findAllByUserIdOrderByDayOfWeekAscStartTimeAsc(
				userId);
		List<Task> scheduledTasks = tasksInRange(userId, weekStart, horizonDays, zone);

		List<Seed> seeds = carveSeeds(weekStart, horizonDays, duration, rules, commitments, scheduledTasks, zone);
		boolean minimumFallback = false;
		if (seeds.isEmpty() && !recovery && habit.getMeasurementType() == MeasurementType.TIME
				&& habit.getMinimumTarget() != null && habit.getMinimumTarget() < duration) {
			duration = habit.getMinimumTarget();
			seeds = carveSeeds(weekStart, horizonDays, duration, rules, commitments, scheduledTasks, zone);
			minimumFallback = !seeds.isEmpty();
		}
		List<CandidateSlot> candidates = selectTop(seeds, needed, duration);

		List<String> warnings = new ArrayList<>();
		if (candidates.isEmpty()) {
			warnings.add("No free slots fit the planning horizon");
		}
		else if (candidates.size() < needed) {
			warnings.add("Only %d of %d planned sessions fit the availability"
					.formatted(candidates.size(), needed));
		}
		if (minimumFallback) {
			warnings.add("Minimum target proposed because the normal target does not fit");
		}
		if (recovery) {
			warnings.add("Recovery plan uses fewer actions and minimum targets");
		}

		String explanation = "Planned %d session(s) for '%s' between %s and %s from %d free slot(s)"
				.formatted(candidates.size(), habit.getTitle(), weekStart, weekEnd, seeds.size());

		PlanProposal proposal = new PlanProposal(
				UUID.randomUUID(),
				userId,
				habit.getId(),
				null,
				habitSnapshot(habit),
				writeJson(candidates),
				explanation,
				writeJson(warnings),
				Instant.now().plus(7, ChronoUnit.DAYS));

		proposalRepository.save(proposal);

		return toResponse(proposal, habit.getTitle(), weekStart, weekEnd, candidates, warnings);
	}

	@Transactional(readOnly = true)
	public List<PlanProposalResponse> listProposals(UUID userId, ProposalStatus status) {
		List<PlanProposal> proposals = status != null
				? proposalRepository.findAllByUserIdAndStatusOrderByCreatedAtDesc(userId, status)
				: proposalRepository.findAllByUserIdOrderByCreatedAtDesc(userId);
		return proposals.stream()
				.map(proposal -> toResponse(proposal, null, null, null, readCandidates(proposal),
						readWarnings(proposal)))
				.toList();
	}

	public PlanProposalResponse acceptProposal(UUID userId, UUID id, AcceptPlanProposalRequest request) {
		PlanProposal proposal = proposalRepository.findByIdAndUserId(id, userId)
				.orElseThrow(() -> new ProposalNotFoundException(id));
		requirePending(proposal);
		requireFresh(proposal);

		List<CandidateSlot> candidates = readCandidates(proposal);
		List<CandidateSlot> selected = candidates.stream()
				.filter(slot -> request.slotIds().contains(slot.id()))
				.toList();
		if (selected.size() != request.slotIds().size()) {
			throw new InvalidProposalException("Unknown slot ids in accept request");
		}
		Map<UUID, PlanSlotOverride> overrides = new LinkedHashMap<>();
		for (PlanSlotOverride override : request.slotOverrides()) {
			if (!request.slotIds().contains(override.slotId())) {
				throw new InvalidProposalException("Slot overrides must refer to selected slots");
			}
			if (overrides.put(override.slotId(), override) != null) {
				throw new InvalidProposalException("Duplicate slot override");
			}
		}

		Habit habit = habitRepository.findByIdAndUserId(proposal.getHabitId(), userId)
				.orElseThrow(() -> new HabitNotFoundException(proposal.getHabitId()));
		ZoneId zone = userZone(userId);
		List<AvailabilityRule> rules = ruleRepository.findAllByUserIdAndActiveOrderByDayOfWeekAscStartTimeAsc(
				userId, true);
		List<FixedCommitment> commitments = commitmentRepository.findAllByUserIdOrderByDayOfWeekAscStartTimeAsc(
				userId);
		List<Task> scheduledTasks = new ArrayList<>(taskRepository.findAllByUserIdOrderByCreatedAtDesc(userId));
		for (CandidateSlot slot : selected) {
			PlanSlotOverride override = overrides.get(slot.id());
			LocalDate date = override == null ? slot.date() : override.date();
			LocalTime startTime = override == null ? slot.startTime() : override.startTime();
			LocalTime endTime = override == null ? slot.endTime() : override.endTime();
			if (Duration.between(startTime, endTime).toMinutes() != slot.durationMinutes()) {
				throw new InvalidProposalException("Edited slot must preserve its proposed duration");
			}
			if (!constraintEngine.canPlace(date, startTime, endTime, zone, rules, commitments,
					scheduledTasks, null)) {
				throw new InvalidProposalException("Selected slot no longer fits availability or conflicts");
			}
			Task task = new Task(
					UUID.randomUUID(),
					userId,
					habit.getAreaId(),
					habit.getId(),
					habit.getTitle(),
					null,
					null,
					slot.durationMinutes(),
					minimumForTask(habit, slot.durationMinutes()),
					date.atTime(startTime).atZone(zone).toInstant(),
					date.atTime(endTime).atZone(zone).toInstant(),
					TaskPriority.valueOf(habit.getPriority().name()),
					ScheduleSource.AI_PROPOSAL);
			scheduledTasks.add(taskRepository.save(task));
		}

		proposal.accept();
		proposalRepository.save(proposal);

		return toResponse(proposal, habit.getTitle(), null, null, candidates, readWarnings(proposal));
	}

	public PlanProposalResponse rejectProposal(UUID userId, UUID id) {
		PlanProposal proposal = proposalRepository.findByIdAndUserId(id, userId)
				.orElseThrow(() -> new ProposalNotFoundException(id));
		if (proposal.getStatus() != ProposalStatus.PENDING && proposal.getStatus() != ProposalStatus.EXPIRED) {
			throw new ProposalNotPendingException("Proposal is already " + proposal.getStatus());
		}

		proposal.reject();
		proposalRepository.save(proposal);

		return toResponse(proposal, null, null, null, readCandidates(proposal), readWarnings(proposal));
	}

	private void requirePending(PlanProposal proposal) {
		if (proposal.getStatus() != ProposalStatus.PENDING) {
			throw new ProposalNotPendingException("Proposal is already " + proposal.getStatus());
		}
	}

	private void requireFresh(PlanProposal proposal) {
		if (proposal.isExpired(Instant.now())) {
			proposal.expire();
			proposalRepository.save(proposal);
			throw new ProposalExpiredException();
		}
	}

	private int slotDuration(Habit habit) {
		if (habit.getMeasurementType() == MeasurementType.TIME && habit.getNormalTarget() != null) {
			return habit.getNormalTarget();
		}
		return DEFAULT_SLOT_MINUTES;
	}

	private int minimumDuration(Habit habit) {
		if (habit.getMeasurementType() == MeasurementType.TIME && habit.getMinimumTarget() != null) {
			return habit.getMinimumTarget();
		}
		return Math.min(DEFAULT_SLOT_MINUTES, slotDuration(habit));
	}

	private int slotsNeeded(Habit habit) {
		return switch (habit.getFrequencyType()) {
			case DAILY -> HORIZON_DAYS;
			case WEEKLY -> 1;
			case TIMES_PER_WEEK -> timesFromConfig(habit.getFrequencyConfig(), DEFAULT_WEEKLY_TIMES);
			case TIMES_PER_MONTH -> Math.max(1, timesFromConfig(habit.getFrequencyConfig(), 4) / 4);
		};
	}

	private int timesFromConfig(String frequencyConfig, int fallback) {
		if (frequencyConfig == null) {
			return fallback;
		}
		try {
			JsonNode root = objectMapper.readTree(frequencyConfig);
			JsonNode times = root.path("times");
			if (times.isNumber() && times.intValue() > 0) {
				return times.intValue();
			}
		}
		catch (JacksonException exception) {
			// fall through to fallback
		}
		return fallback;
	}

	private Integer minimumForTask(Habit habit, int durationMinutes) {
		if (habit.getMeasurementType() != MeasurementType.TIME || habit.getMinimumTarget() == null) {
			return null;
		}
		return Math.min(habit.getMinimumTarget(), durationMinutes);
	}

	private List<Task> tasksInRange(UUID userId, LocalDate weekStart, int horizonDays, ZoneId zone) {
		Instant from = weekStart.atStartOfDay(zone).toInstant();
		Instant to = weekStart.plusDays(horizonDays).atStartOfDay(zone).toInstant();
		return taskRepository.findAllByUserIdAndScheduledStartBetweenOrderByScheduledStartAsc(userId, from, to);
	}

	private List<Seed> carveSeeds(LocalDate weekStart, int horizonDays, int duration, List<AvailabilityRule> rules,
			List<FixedCommitment> commitments, List<Task> scheduledTasks, ZoneId zone) {
		List<Seed> seeds = new ArrayList<>();
		for (int offset = 0; offset < horizonDays; offset++) {
			LocalDate date = weekStart.plusDays(offset);
			for (PlanningWindow free : constraintEngine.freeWindows(
					date, zone, rules, commitments, scheduledTasks, null)) {
				seeds.addAll(carve(free, duration));
			}
		}
		return seeds;
	}

	private List<Seed> carve(PlanningWindow free, int duration) {
		List<Seed> seeds = new ArrayList<>();
		LocalTime cursor = free.startTime();
		while (!cursor.plusMinutes(duration).isAfter(free.endTime())) {
			LocalTime slotStart = cursor;
			LocalTime slotEnd = cursor.plusMinutes(duration);
			seeds.add(new Seed(free.date(), slotStart, slotEnd, free.preferred()));
			cursor = slotEnd;
		}
		return seeds;
	}

	private List<CandidateSlot> selectTop(List<Seed> seeds, int needed, int duration) {
		List<Seed> remaining = new ArrayList<>(seeds);
		List<Seed> picked = new ArrayList<>();
		List<CandidateSlot> candidates = new ArrayList<>();

		while (!remaining.isEmpty() && picked.size() < needed) {
			Seed best = null;
			double bestScore = Double.NEGATIVE_INFINITY;
			double bestPreference = 0;
			double bestSpacing = 0;
			for (Seed seed : remaining) {
				double preference = seed.preferred() ? 1.0 : 0.5;
				double spacing = spacingQuality(seed, picked);
				double total = 0.6 * preference + 0.4 * spacing;
				if (best == null || total > bestScore
						|| (total == bestScore && compareSeed(seed, best) < 0)) {
					best = seed;
					bestScore = total;
					bestPreference = preference;
					bestSpacing = spacing;
				}
			}
			picked.add(best);
			remaining.remove(best);
			candidates.add(toCandidate(best, duration, bestPreference, bestSpacing, picked));
		}

		candidates.sort(Comparator.comparing(CandidateSlot::date).thenComparing(CandidateSlot::startTime));
		return candidates;
	}

	private int compareSeed(Seed first, Seed second) {
		int byDate = first.date().compareTo(second.date());
		if (byDate != 0) {
			return byDate;
		}
		return first.start().compareTo(second.start());
	}

	private double spacingQuality(Seed seed, List<Seed> picked) {
		if (picked.isEmpty()) {
			return 1.0;
		}
		long minGap = Long.MAX_VALUE;
		for (Seed other : picked) {
			long gap = Math.abs(ChronoUnit.DAYS.between(seed.date(), other.date()));
			minGap = Math.min(minGap, gap);
		}
		if (minGap >= 2) {
			return 1.0;
		}
		if (minGap == 1) {
			return 0.7;
		}
		return 0.3;
	}

	private CandidateSlot toCandidate(Seed seed, int duration, double preference, double spacing,
			List<Seed> picked) {
		List<String> reasons = new ArrayList<>();
		reasons.add("Fits the available time without conflicts");
		if (preference >= 1.0) {
			reasons.add("Inside the preferred window");
		}
		if (picked.size() > 1 && spacing >= 1.0) {
			reasons.add("Well spaced from the other sessions");
		}
		return new CandidateSlot(
				UUID.randomUUID(),
				seed.date(),
				seed.start(),
				seed.end(),
				duration,
				preference,
				spacing,
				List.copyOf(reasons));
	}

	private String habitSnapshot(Habit habit) {
		Map<String, Object> snapshot = new LinkedHashMap<>();
		snapshot.put("habitId", habit.getId().toString());
		snapshot.put("title", habit.getTitle());
		snapshot.put("measurementType", habit.getMeasurementType().name());
		snapshot.put("frequencyType", habit.getFrequencyType().name());
		snapshot.put("normalTarget", habit.getNormalTarget());
		snapshot.put("minimumTarget", habit.getMinimumTarget());
		return writeJson(snapshot);
	}

	private String writeJson(Object value) {
		try {
			return objectMapper.writeValueAsString(value);
		}
		catch (JacksonException exception) {
			throw new IllegalStateException("Failed to serialize proposal data", exception);
		}
	}

	private List<CandidateSlot> readCandidates(PlanProposal proposal) {
		try {
			JsonNode root = objectMapper.readTree(proposal.getCandidateSlots());
			List<CandidateSlot> candidates = new ArrayList<>();
			for (JsonNode node : root) {
				candidates.add(new CandidateSlot(
						UUID.fromString(node.path("id").asString()),
						LocalDate.parse(node.path("date").asString()),
						LocalTime.parse(node.path("startTime").asString()),
						LocalTime.parse(node.path("endTime").asString()),
						node.path("durationMinutes").intValue(),
						node.path("preferenceFit").asDouble(),
						node.path("spacingQuality").asDouble(),
						readStrings(node.path("reasons"))));
			}
			return candidates;
		}
		catch (JacksonException exception) {
			throw new IllegalStateException("Stored proposal data is unreadable", exception);
		}
	}

	private List<String> readWarnings(PlanProposal proposal) {
		try {
			JsonNode root = objectMapper.readTree(proposal.getWarnings());
			return readStrings(root);
		}
		catch (JacksonException exception) {
			throw new IllegalStateException("Stored proposal data is unreadable", exception);
		}
	}

	private List<String> readStrings(JsonNode array) {
		List<String> values = new ArrayList<>();
		for (JsonNode item : array) {
			values.add(item.asString());
		}
		return values;
	}

	private PlanProposalResponse toResponse(PlanProposal proposal, String habitTitle, LocalDate weekStart,
			LocalDate weekEnd, List<CandidateSlot> candidates, List<String> warnings) {
		return new PlanProposalResponse(
				proposal.getId(),
				proposal.getHabitId(),
				habitTitle,
				weekStart,
				weekEnd,
				proposal.getStatus(),
				proposal.getExpiresAt(),
				candidates,
				proposal.getExplanation(),
				warnings,
				proposal.getCreatedAt());
	}

	private ZoneId userZone(UUID userId) {
		User user = userRepository.findById(userId)
				.orElseThrow(() -> new UserNotFoundException(userId));
		return ZoneId.of(user.getTimezone());
	}

	private record Seed(LocalDate date, LocalTime start, LocalTime end, boolean preferred) {
	}
}
