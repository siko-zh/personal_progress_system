package com.sikich.pps.planning.ai;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.integrations.ai.PlanningModelProvider;
import com.sikich.pps.planning.ai.dto.ChangeProposalRequest;
import com.sikich.pps.planning.ai.dto.ChangeProposalResponse;
import com.sikich.pps.planning.area.AreaRepository;
import com.sikich.pps.tracking.habit.FrequencyType;
import com.sikich.pps.tracking.habit.Habit;
import com.sikich.pps.tracking.habit.HabitNotFoundException;
import com.sikich.pps.tracking.habit.HabitPriority;
import com.sikich.pps.tracking.habit.HabitRepository;
import com.sikich.pps.tracking.habit.HabitService;
import com.sikich.pps.tracking.habit.MeasurementType;
import com.sikich.pps.tracking.habit.RevisionSource;
import com.sikich.pps.tracking.habit.TargetUnit;
import com.sikich.pps.tracking.habit.dto.UpdateHabitRequest;
import com.sikich.pps.tracking.habit.dto.UpdateHabitRequest;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@Service
@Transactional
public class ChangeProposalService {

	static final String SYSTEM_PROMPT_TEMPLATE = """
			You convert the user's natural-language edit request into structured changes for a habit.
			Respond with JSON ONLY, no other text.
			Current habit:
			%s
			Schema:
			{"changes": {"field": value}}
			Allowed fields: title, description, areaId (UUID string), measurementType (TIME | COUNT | BOOLEAN | OPTIONAL_RESULT), frequencyType (DAILY | WEEKLY | TIMES_PER_WEEK | TIMES_PER_MONTH), frequencyConfig (JSON string), normalTarget (positive integer), minimumTarget (positive integer), targetUnit (MINUTES | HOURS | TASKS | TIMES), preferredTimeWindows (JSON string), avoidTimeWindows (JSON string), priority (LOW | MEDIUM | HIGH), active (boolean).
			Rules:
			- Include ONLY fields the user asked to change.
			- TIME targets are minutes.
			- Return {"changes": {}} when nothing should change.
			- Never invent values the user did not state; omit unknown fields.
			""";

	private static final Set<String> ALLOWED_FIELDS = Set.of(
			"title", "description", "areaId", "measurementType", "frequencyType", "frequencyConfig",
			"normalTarget", "minimumTarget", "targetUnit", "preferredTimeWindows", "avoidTimeWindows",
			"priority", "active");

	private final ChangeProposalRepository proposalRepository;
	private final HabitRepository habitRepository;
	private final HabitService habitService;
	private final AreaRepository areaRepository;
	private final PlanningModelProvider modelProvider;
	private final ObjectMapper objectMapper;

	public ChangeProposalService(ChangeProposalRepository proposalRepository, HabitRepository habitRepository,
			HabitService habitService, AreaRepository areaRepository,
			PlanningModelProvider modelProvider, ObjectMapper objectMapper) {
		this.proposalRepository = proposalRepository;
		this.habitRepository = habitRepository;
		this.habitService = habitService;
		this.areaRepository = areaRepository;
		this.modelProvider = modelProvider;
		this.objectMapper = objectMapper;
	}

	public ChangeProposalResponse proposeChange(UUID userId, ChangeProposalRequest request) {
		if (!"HABIT".equals(request.targetEntity().trim().toUpperCase(Locale.ROOT))) {
			throw new InvalidProposalException("Unsupported target entity: " + request.targetEntity());
		}

		Habit habit = habitRepository.findByIdAndUserId(request.entityId(), userId)
				.orElseThrow(() -> new HabitNotFoundException(request.entityId()));

		String rawJson = modelProvider.generateStructuredJson(
				SYSTEM_PROMPT_TEMPLATE.formatted(habitSummary(habit)), request.text().trim());

		Map<String, Object> requested = parseRequestedChanges(rawJson);
		Validation validation = validateChanges(userId, habit, requested);

		Map<String, Object> before = new LinkedHashMap<>();
		Map<String, Object> after = new LinkedHashMap<>();
		for (String field : requested.keySet()) {
			before.put(field, currentValue(habit, field));
			after.put(field, validation.normalized().get(field));
		}
		Map<String, Object> validationResult = Map.of(
				"valid", validation.errors().isEmpty(),
				"errors", validation.errors());

		ChangeProposal proposal = new ChangeProposal(
				UUID.randomUUID(), userId, "HABIT", habit.getId(),
				requested, validationResult, before, after);
		proposalRepository.save(proposal);

		return ChangeProposalResponse.from(proposal);
	}

	public ChangeProposalResponse confirmChange(UUID userId, UUID id) {
		ChangeProposal proposal = proposalRepository.findByIdAndUserId(id, userId)
				.orElseThrow(() -> new ProposalNotFoundException(id));
		if (proposal.getStatus() != ChangeProposalStatus.PENDING) {
			throw new ProposalNotPendingException("Proposal is already " + proposal.getStatus());
		}
		if (!proposal.isValid()) {
			throw new InvalidProposalException("Proposal did not pass validation");
		}

		habitService.updateHabit(userId, proposal.getEntityId(), toUpdateRequest(proposal.getAfterSnapshot()),
				RevisionSource.AI_PROPOSAL_CONFIRMED);

		proposal.confirm();
		proposalRepository.save(proposal);

		return ChangeProposalResponse.from(proposal);
	}

	public ChangeProposalResponse rejectChange(UUID userId, UUID id) {
		ChangeProposal proposal = proposalRepository.findByIdAndUserId(id, userId)
				.orElseThrow(() -> new ProposalNotFoundException(id));
		if (proposal.getStatus() != ChangeProposalStatus.PENDING) {
			throw new ProposalNotPendingException("Proposal is already " + proposal.getStatus());
		}

		proposal.reject();
		proposalRepository.save(proposal);

		return ChangeProposalResponse.from(proposal);
	}

	private Map<String, Object> parseRequestedChanges(String rawJson) {
		JsonNode root;
		try {
			root = objectMapper.readTree(rawJson);
		}
		catch (Exception exception) {
			throw new InvalidProposalException("Model returned invalid JSON");
		}
		JsonNode changes = root.path("changes");
		if (changes.isMissingNode() || changes.isNull() || !changes.isObject()) {
			throw new InvalidProposalException("Model response must contain a 'changes' object");
		}
		Map<String, Object> requested = new LinkedHashMap<>();
		changes.properties().forEach(entry -> requested.put(entry.getKey(), toJavaValue(entry.getValue())));
		return requested;
	}

	private Object toJavaValue(JsonNode node) {
		if (node.isNull()) {
			return null;
		}
		if (node.isBoolean()) {
			return node.asBoolean();
		}
		if (node.isNumber()) {
			return node.intValue();
		}
		if (node.isString()) {
			return node.asString();
		}
		return node.toString();
	}

	private Validation validateChanges(UUID userId, Habit habit, Map<String, Object> requested) {
		List<String> errors = new ArrayList<>();
		Map<String, Object> normalized = new LinkedHashMap<>();

		for (Map.Entry<String, Object> change : requested.entrySet()) {
			String field = change.getKey();
			Object value = change.getValue();
			if (!ALLOWED_FIELDS.contains(field)) {
				errors.add("Unknown field: '" + field + "'");
				continue;
			}
			try {
				normalized.put(field, normalizeField(userId, habit, field, value));
			}
			catch (InvalidProposalException exception) {
				errors.add(exception.getMessage());
			}
		}

		Integer effectiveNormal = normalized.containsKey("normalTarget")
				? (Integer) normalized.get("normalTarget")
				: habit.getNormalTarget();
		Integer effectiveMinimum = normalized.containsKey("minimumTarget")
				? (Integer) normalized.get("minimumTarget")
				: habit.getMinimumTarget();
		if (effectiveNormal != null && effectiveMinimum != null && effectiveMinimum > effectiveNormal) {
			errors.add("minimumTarget must not exceed normalTarget");
		}

		return new Validation(normalized, errors);
	}

	private Object normalizeField(UUID userId, Habit habit, String field, Object value) {
		return switch (field) {
			case "title" -> {
				if (!(value instanceof String text) || text.isBlank()) {
					throw new InvalidProposalException("Field 'title' must be a non-empty string");
				}
				yield text.trim();
			}
			case "description" -> {
				if (!(value instanceof String text)) {
					throw new InvalidProposalException("Field 'description' must be a string");
				}
				yield text;
			}
			case "areaId" -> {
				if (!(value instanceof String text)) {
					throw new InvalidProposalException("Field 'areaId' must be a UUID string");
				}
				UUID areaId;
				try {
					areaId = UUID.fromString(text.trim());
				}
				catch (IllegalArgumentException exception) {
					throw new InvalidProposalException("Field 'areaId' must be a UUID string");
				}
				areaRepository.findByIdAndUserId(areaId, userId)
						.orElseThrow(() -> new InvalidProposalException("Unknown area: '" + text.trim() + "'"));
				yield areaId.toString();
			}
			case "measurementType" -> parseEnum(value, "measurementType", MeasurementType.class);
			case "frequencyType" -> parseEnum(value, "frequencyType", FrequencyType.class);
			case "targetUnit" -> parseEnum(value, "targetUnit", TargetUnit.class);
			case "priority" -> parseEnum(value, "priority", HabitPriority.class);
			case "frequencyConfig", "preferredTimeWindows", "avoidTimeWindows" -> {
				if (!(value instanceof String text)) {
					throw new InvalidProposalException("Field '" + field + "' must be a JSON string");
				}
				try {
					objectMapper.readTree(text);
				}
				catch (Exception exception) {
					throw new InvalidProposalException("Field '" + field + "' must be valid JSON");
				}
				yield text;
			}
			case "normalTarget", "minimumTarget" -> {
				if (!(value instanceof Number number) || number.intValue() <= 0) {
					throw new InvalidProposalException("Field '" + field + "' must be a positive number");
				}
				yield number.intValue();
			}
			case "active" -> {
				if (!(value instanceof Boolean flag)) {
					throw new InvalidProposalException("Field 'active' must be a boolean");
				}
				yield flag;
			}
			default -> throw new InvalidProposalException("Unknown field: '" + field + "'");
		};
	}

	private String parseEnum(Object value, String field, Class<? extends Enum<?>> type) {
		if (!(value instanceof String text)) {
			throw new InvalidProposalException("Field '" + field + "' must be a string");
		}
		String wanted = text.trim().toUpperCase(Locale.ROOT);
		for (Enum<?> constant : type.getEnumConstants()) {
			if (constant.name().equals(wanted)) {
				return constant.name();
			}
		}
		throw new InvalidProposalException("Unknown " + field + ": '" + text.trim() + "'");
	}

	private Object currentValue(Habit habit, String field) {
		return switch (field) {
			case "title" -> habit.getTitle();
			case "description" -> habit.getDescription();
			case "areaId" -> habit.getAreaId() == null ? null : habit.getAreaId().toString();
			case "measurementType" -> habit.getMeasurementType().name();
			case "frequencyType" -> habit.getFrequencyType().name();
			case "frequencyConfig" -> habit.getFrequencyConfig();
			case "normalTarget" -> habit.getNormalTarget();
			case "minimumTarget" -> habit.getMinimumTarget();
			case "targetUnit" -> habit.getTargetUnit() == null ? null : habit.getTargetUnit().name();
			case "preferredTimeWindows" -> habit.getPreferredTimeWindows();
			case "avoidTimeWindows" -> habit.getAvoidTimeWindows();
			case "priority" -> habit.getPriority().name();
			case "active" -> habit.isActive();
			default -> null;
		};
	}

	private UpdateHabitRequest toUpdateRequest(Map<String, Object> after) {
		return new UpdateHabitRequest(
				(String) after.get("title"),
				(String) after.get("description"),
				after.get("goalId") != null ? UUID.fromString((String) after.get("goalId")) : null,
				after.get("areaId") != null ? UUID.fromString((String) after.get("areaId")) : null,
				after.get("measurementType") != null
						? MeasurementType.valueOf((String) after.get("measurementType")) : null,
				after.get("frequencyType") != null
						? FrequencyType.valueOf((String) after.get("frequencyType")) : null,
				(String) after.get("frequencyConfig"),
				(Integer) after.get("normalTarget"),
				(Integer) after.get("minimumTarget"),
				after.get("targetUnit") != null ? TargetUnit.valueOf((String) after.get("targetUnit")) : null,
				(String) after.get("preferredTimeWindows"),
				(String) after.get("avoidTimeWindows"),
				after.get("priority") != null ? HabitPriority.valueOf((String) after.get("priority")) : null,
				(Boolean) after.get("active"));
	}

	private String habitSummary(Habit habit) {
		return "{\"id\":\"%s\",\"title\":\"%s\",\"normalTarget\":%s,\"minimumTarget\":%s,"
				.formatted(habit.getId(), habit.getTitle(), habit.getNormalTarget(), habit.getMinimumTarget())
				+ "\"frequencyType\":\"%s\"}".formatted(habit.getFrequencyType().name());
	}

	private record Validation(Map<String, Object> normalized, List<String> errors) {
	}
}
