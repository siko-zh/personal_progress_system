package com.sikich.pps.planning.ai;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

import org.springframework.stereotype.Service;

import com.sikich.pps.integrations.ai.PlanningModelProvider;
import com.sikich.pps.planning.ai.dto.HabitProposalRequest;
import com.sikich.pps.planning.ai.dto.HabitProposalResponse;
import com.sikich.pps.planning.area.Area;
import com.sikich.pps.planning.area.AreaRepository;
import com.sikich.pps.tracking.habit.FrequencyType;
import com.sikich.pps.tracking.habit.MeasurementType;
import com.sikich.pps.tracking.habit.TargetUnit;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@Service
public class HabitProposalService {

	static final String SYSTEM_PROMPT = """
			You extract a habit definition from the user's message. Respond with JSON ONLY, no other text.
			Schema:
			{
			  "intent": {
			    "title": "short habit title in the same language as the user message, max 80 chars",
			    "measurementType": "TIME | COUNT | BOOLEAN | OPTIONAL_RESULT",
			    "normalTarget": number or null,
			    "minimumTarget": number or null,
			    "frequency": {"type": "DAILY | WEEKLY | TIMES_PER_WEEK | TIMES_PER_MONTH", "value": number or null}
			  },
			  "availability": {"available": [], "preferred": [], "avoid": [], "fixed": []},
			  "constraints": ["free-form strings"],
			  "suggestedArea": "area name or null"
			}
			Rules:
			- TIME targets are minutes (for example "an hour" is 60). COUNT targets are counts (for example "2 tasks" is 2).
			- minimumTarget must not exceed normalTarget; omit minimumTarget when the user did not mention a lighter version.
			- frequency value is required for TIMES_PER_WEEK and TIMES_PER_MONTH (for example "4 times a week" is {"type":"TIMES_PER_WEEK","value":4}); omit it for DAILY and WEEKLY.
			- When the message contains no clear habit, return {"intent": null} with empty availability and constraints.
			- suggestedArea is a short area name when the message mentions one (for example "Spring" or "English"), otherwise null.
			""";

	private final PlanningModelProvider modelProvider;
	private final AreaRepository areaRepository;
	private final ObjectMapper objectMapper;

	public HabitProposalService(PlanningModelProvider modelProvider, AreaRepository areaRepository,
			ObjectMapper objectMapper) {
		this.modelProvider = modelProvider;
		this.areaRepository = areaRepository;
		this.objectMapper = objectMapper;
	}

	public HabitProposalResponse proposeHabit(UUID userId, HabitProposalRequest request) {
		String rawJson = modelProvider.generateStructuredJson(SYSTEM_PROMPT, request.text().trim());

		JsonNode root = parseJson(rawJson);
		JsonNode intent = root.path("intent");
		if (intent.isMissingNode() || intent.isNull()) {
			throw new InvalidProposalException("No clear habit found in the message");
		}

		String title = requiredText(intent, "title", 255);
		MeasurementType measurementType = parseEnum(intent, "measurementType", MeasurementType.class);
		FrequencyType frequencyType = parseFrequencyType(intent);
		Integer frequencyValue = parseFrequencyValue(intent, frequencyType);
		Integer normalTarget = parseTarget(intent, "normalTarget");
		Integer minimumTarget = parseTarget(intent, "minimumTarget");
		if (normalTarget != null && minimumTarget != null && minimumTarget > normalTarget) {
			throw new InvalidProposalException("minimumTarget must not exceed normalTarget");
		}

		String suggestedAreaTitle = textOrNull(root, "suggestedArea");
		AreaMatch areaMatch = matchArea(userId, suggestedAreaTitle);

		List<String> warnings = new ArrayList<>();
		if (suggestedAreaTitle != null && areaMatch.areaId() == null) {
			warnings.add("Area '%s' was not found; the habit can be created without an area"
					.formatted(suggestedAreaTitle));
		}

		return new HabitProposalResponse(
				title,
				measurementType,
				frequencyType,
				frequencyValue,
				normalTarget,
				minimumTarget,
				defaultUnit(measurementType),
				areaMatch.areaId(),
				areaMatch.areaTitle(),
				suggestedAreaTitle,
				List.copyOf(warnings));
	}

	private JsonNode parseJson(String rawJson) {
		try {
			return objectMapper.readTree(rawJson);
		}
		catch (Exception exception) {
			throw new InvalidProposalException("Model returned invalid JSON");
		}
	}

	private String requiredText(JsonNode intent, String field, int maxLength) {
		String value = textOrNull(intent, field);
		if (value == null || value.isBlank()) {
			throw new InvalidProposalException("Model response is missing '" + field + "'");
		}
		if (value.length() > maxLength) {
			throw new InvalidProposalException("Field '" + field + "' is too long");
		}
		return value.trim();
	}

	private String textOrNull(JsonNode node, String field) {
		JsonNode value = node.path(field);
		if (value.isMissingNode() || value.isNull()) {
			return null;
		}
		if (!value.isString()) {
			throw new InvalidProposalException("Field '" + field + "' must be a string");
		}
		String text = value.asString().trim();
		return text.isEmpty() ? null : text;
	}

	private <E extends Enum<E>> E parseEnum(JsonNode intent, String field, Class<E> type) {
		String value = textOrNull(intent, field);
		if (value == null) {
			throw new InvalidProposalException("Model response is missing '" + field + "'");
		}
		try {
			return Enum.valueOf(type, value.trim().toUpperCase(Locale.ROOT));
		}
		catch (IllegalArgumentException exception) {
			throw new InvalidProposalException("Unknown " + field + ": '" + value + "'");
		}
	}

	private FrequencyType parseFrequencyType(JsonNode intent) {
		JsonNode frequency = intent.path("frequency");
		if (frequency.isMissingNode() || frequency.isNull() || !frequency.isObject()) {
			throw new InvalidProposalException("Model response is missing 'frequency'");
		}
		return parseEnumFromNode(frequency, "type", FrequencyType.class);
	}

	private <E extends Enum<E>> E parseEnumFromNode(JsonNode node, String field, Class<E> type) {
		String value = textOrNull(node, field);
		if (value == null) {
			throw new InvalidProposalException("Model response is missing 'frequency.type'");
		}
		try {
			return Enum.valueOf(type, value.trim().toUpperCase(Locale.ROOT));
		}
		catch (IllegalArgumentException exception) {
			throw new InvalidProposalException("Unknown frequency type: '" + value + "'");
		}
	}

	private Integer parseFrequencyValue(JsonNode intent, FrequencyType frequencyType) {
		JsonNode frequency = intent.path("frequency");
		JsonNode value = frequency.path("value");
		boolean needsValue = frequencyType == FrequencyType.TIMES_PER_WEEK
				|| frequencyType == FrequencyType.TIMES_PER_MONTH;
		if (value.isMissingNode() || value.isNull()) {
			if (needsValue) {
				throw new InvalidProposalException("Frequency value is required for " + frequencyType);
			}
			return 1;
		}
		if (!value.isNumber() || value.intValue() <= 0) {
			throw new InvalidProposalException("Frequency value must be a positive number");
		}
		return value.intValue();
	}

	private Integer parseTarget(JsonNode intent, String field) {
		JsonNode value = intent.path(field);
		if (value.isMissingNode() || value.isNull()) {
			return null;
		}
		if (!value.isNumber() || value.intValue() <= 0) {
			throw new InvalidProposalException("Field '" + field + "' must be a positive number");
		}
		return value.intValue();
	}

	private TargetUnit defaultUnit(MeasurementType measurementType) {
		return switch (measurementType) {
			case TIME -> TargetUnit.MINUTES;
			case COUNT -> TargetUnit.TASKS;
			case BOOLEAN, OPTIONAL_RESULT -> null;
		};
	}

	private AreaMatch matchArea(UUID userId, String suggestedAreaTitle) {
		if (suggestedAreaTitle == null) {
			return new AreaMatch(null, null);
		}
		String wanted = suggestedAreaTitle.trim().toLowerCase(Locale.ROOT);
		List<Area> areas = areaRepository.findAllByUserId(userId);
		for (Area area : areas) {
			if (area.getTitle().trim().toLowerCase(Locale.ROOT).equals(wanted)) {
				return new AreaMatch(area.getId(), area.getTitle());
			}
		}
		for (Area area : areas) {
			String title = area.getTitle().trim().toLowerCase(Locale.ROOT);
			if (title.contains(wanted) || wanted.contains(title)) {
				return new AreaMatch(area.getId(), area.getTitle());
			}
		}
		return new AreaMatch(null, null);
	}

	private record AreaMatch(UUID areaId, String areaTitle) {
	}
}
