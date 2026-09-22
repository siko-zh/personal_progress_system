package com.sikich.pps.planning.ai;

import java.time.LocalTime;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.List;

import org.springframework.stereotype.Service;

import com.sikich.pps.integrations.ai.PlanningModelProvider;
import com.sikich.pps.planning.ai.dto.AvailabilityParseRequest;
import com.sikich.pps.planning.ai.dto.AvailabilityProposalResponse;
import com.sikich.pps.planning.ai.dto.ProposedWindow;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@Service
public class AvailabilityProposalService {

	static final String SYSTEM_PROMPT = """
			You extract the user's availability from their message. Respond with JSON ONLY, no other text.
			Schema:
			{
			  "available": [{"dayOfWeek": 1-7, "startTime": "HH:mm", "endTime": "HH:mm"}],
			  "preferred": [{"dayOfWeek": 1-7, "startTime": "HH:mm", "endTime": "HH:mm"}],
			  "avoid": [{"dayOfWeek": 1-7, "startTime": "HH:mm", "endTime": "HH:mm"}],
			  "fixed": [{"dayOfWeek": 1-7, "startTime": "HH:mm", "endTime": "HH:mm", "title": "short label"}],
			  "constraints": ["free-form strings for anything that is not a time window"]
			}
			Rules:
			- dayOfWeek is ISO: 1 Monday, 2 Tuesday, 3 Wednesday, 4 Thursday, 5 Friday, 6 Saturday, 7 Sunday.
			- Times are 24-hour "HH:mm". Convert expressions like "после 13", "с 11 до 15", "до двух", "к трем" into concrete times.
			- Every window MUST have both startTime and endTime. When the message gives only a start ("после 14 свободен"), set endTime to the next stated boundary (for example the start of the evening commitment); when no boundary exists, put the remark into constraints instead of inventing a window.
			- available = the user can do the activity. preferred = the user would rather do it here. avoid = the user does not want it here. fixed = something else already occupies this time (classes, training, work).
			- A training or class in the evening is fixed, not avoid.
			- Energy remarks ("буду уставший", "сложное не ставить"), one-off notes and anything without a concrete time go to constraints, never into windows.
			- Empty arrays when the message says nothing about that category. "title" is required for fixed entries only.
			""";

	private final PlanningModelProvider modelProvider;
	private final ObjectMapper objectMapper;

	public AvailabilityProposalService(PlanningModelProvider modelProvider, ObjectMapper objectMapper) {
		this.modelProvider = modelProvider;
		this.objectMapper = objectMapper;
	}

	public AvailabilityProposalResponse parseAvailability(AvailabilityParseRequest request) {
		String rawJson = modelProvider.generateStructuredJson(SYSTEM_PROMPT, request.text().trim());

		JsonNode root = parseJson(rawJson);
		List<String> warnings = new ArrayList<>();

		return new AvailabilityProposalResponse(
				parseWindows(root, "available", false, warnings),
				parseWindows(root, "preferred", false, warnings),
				parseWindows(root, "avoid", false, warnings),
				parseWindows(root, "fixed", true, warnings),
				parseStrings(root, "constraints"),
				List.copyOf(warnings));
	}

	private JsonNode parseJson(String rawJson) {
		try {
			JsonNode root = objectMapper.readTree(rawJson);
			if (!root.isObject()) {
				throw new InvalidProposalException("Model returned invalid JSON");
			}
			return root;
		}
		catch (InvalidProposalException exception) {
			throw exception;
		}
		catch (Exception exception) {
			throw new InvalidProposalException("Model returned invalid JSON");
		}
	}

	private List<ProposedWindow> parseWindows(JsonNode root, String field, boolean requireTitle,
			List<String> warnings) {
		JsonNode array = root.path(field);
		if (array.isMissingNode() || array.isNull()) {
			return List.of();
		}
		if (!array.isArray()) {
			throw new InvalidProposalException("Field '" + field + "' must be an array");
		}

		List<ProposedWindow> windows = new ArrayList<>();
		for (JsonNode item : array) {
			windows.add(parseWindow(item, field, requireTitle, warnings));
		}
		return List.copyOf(windows);
	}

	private ProposedWindow parseWindow(JsonNode item, String field, boolean requireTitle,
			List<String> warnings) {
		if (!item.isObject()) {
			throw new InvalidProposalException("Entries of '" + field + "' must be objects");
		}

		int day = parseDay(item, field);
		LocalTime start = parseTime(item, field, "startTime");
		LocalTime end = parseTime(item, field, "endTime");
		if (!end.isAfter(start)) {
			throw new InvalidProposalException(
					"Window end must be after window start in '" + field + "'");
		}

		String title = null;
		JsonNode titleNode = item.path("title");
		if (!titleNode.isMissingNode() && !titleNode.isNull()) {
			if (!titleNode.isString() || titleNode.asString().isBlank()) {
				throw new InvalidProposalException("Window title in '" + field + "' must be a string");
			}
			title = titleNode.asString().trim();
		}
		if (requireTitle && title == null) {
			warnings.add("Fixed entry without a title was kept with an empty label");
			title = "";
		}

		return new ProposedWindow(day, start.toString(), end.toString(), title);
	}

	private int parseDay(JsonNode item, String field) {
		JsonNode day = item.path("dayOfWeek");
		if (day.isMissingNode() || day.isNull() || !day.isNumber() || day.intValue() < 1 || day.intValue() > 7) {
			throw new InvalidProposalException(
					"Window in '" + field + "' must have dayOfWeek between 1 and 7");
		}
		return day.intValue();
	}

	private LocalTime parseTime(JsonNode item, String field, String timeField) {
		JsonNode time = item.path(timeField);
		if (time.isMissingNode() || time.isNull() || !time.isString()) {
			throw new InvalidProposalException(
					"Window in '" + field + "' must have '" + timeField + "' as \"HH:mm\"");
		}
		try {
			return LocalTime.parse(time.asString().trim());
		}
		catch (DateTimeParseException exception) {
			throw new InvalidProposalException(
					"Window in '" + field + "' has invalid time '" + time.asString().trim() + "'");
		}
	}

	private List<String> parseStrings(JsonNode root, String field) {
		JsonNode array = root.path(field);
		if (array.isMissingNode() || array.isNull()) {
			return List.of();
		}
		if (!array.isArray()) {
			throw new InvalidProposalException("Field '" + field + "' must be an array");
		}
		List<String> values = new ArrayList<>();
		for (JsonNode item : array) {
			if (!item.isString() || item.asString().isBlank()) {
				throw new InvalidProposalException("Entries of '" + field + "' must be non-empty strings");
			}
			values.add(item.asString().trim());
		}
		return List.copyOf(values);
	}
}
