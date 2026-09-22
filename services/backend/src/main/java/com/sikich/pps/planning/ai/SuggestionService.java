package com.sikich.pps.planning.ai;

import java.time.LocalTime;
import java.time.ZoneId;
import java.time.format.TextStyle;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.identity.user.User;
import com.sikich.pps.identity.user.UserRepository;
import com.sikich.pps.planning.ai.dto.SuggestionResponse;
import com.sikich.pps.planning.area.Area;
import com.sikich.pps.planning.area.AreaRepository;
import com.sikich.pps.planning.availability.AvailabilityKind;
import com.sikich.pps.planning.availability.AvailabilityRule;
import com.sikich.pps.planning.availability.AvailabilityRuleRepository;
import com.sikich.pps.planning.availability.AvailabilitySource;
import com.sikich.pps.shared.error.UserNotFoundException;
import com.sikich.pps.tracking.worksession.CompletionStatus;
import com.sikich.pps.tracking.worksession.WorkSession;
import com.sikich.pps.tracking.worksession.WorkSessionRepository;
import com.sikich.pps.planning.task.Task;
import com.sikich.pps.planning.task.TaskRepository;

@Service
@Transactional
public class SuggestionService {

	static final int MIN_SESSIONS = 10;
	static final double MIN_SHARE = 0.40;
	static final int BLOCK_HOURS = 3;

	private final AiSuggestionRepository suggestionRepository;
	private final WorkSessionRepository workSessionRepository;
	private final TaskRepository taskRepository;
	private final AreaRepository areaRepository;
	private final AvailabilityRuleRepository ruleRepository;
	private final UserRepository userRepository;

	public SuggestionService(AiSuggestionRepository suggestionRepository,
			WorkSessionRepository workSessionRepository, TaskRepository taskRepository,
			AreaRepository areaRepository, AvailabilityRuleRepository ruleRepository,
			UserRepository userRepository) {
		this.suggestionRepository = suggestionRepository;
		this.workSessionRepository = workSessionRepository;
		this.taskRepository = taskRepository;
		this.areaRepository = areaRepository;
		this.ruleRepository = ruleRepository;
		this.userRepository = userRepository;
	}

	public List<SuggestionResponse> refreshSuggestions(UUID userId) {
		ZoneId zone = userZone(userId);

		Map<UUID, Task> tasksById = new HashMap<>();
		taskRepository.findAllByUserIdOrderByCreatedAtDesc(userId)
				.forEach(task -> tasksById.put(task.getId(), task));
		Map<UUID, Area> areasById = new HashMap<>();
		areaRepository.findAllByUserId(userId).forEach(area -> areasById.put(area.getId(), area));

		Map<UUID, List<WorkSession>> sessionsByArea = new HashMap<>();
		for (WorkSession session : workSessionRepository.findAllByUserIdOrderByStartedAtDesc(userId)) {
			if (session.getStatus() != CompletionStatus.COMPLETED || session.getDurationMinutes() == null) {
				continue;
			}
			Task task = session.getTaskId() == null ? null : tasksById.get(session.getTaskId());
			if (task == null || task.getAreaId() == null || !areasById.containsKey(task.getAreaId())) {
				continue;
			}
			sessionsByArea.computeIfAbsent(task.getAreaId(), key -> new ArrayList<>()).add(session);
		}

		for (Map.Entry<UUID, List<WorkSession>> entry : sessionsByArea.entrySet()) {
			Area area = areasById.get(entry.getKey());
			Block best = bestBlock(entry.getValue(), zone);
			if (best == null || best.share() < MIN_SHARE) {
				continue;
			}
			if (coveredByPreferredRule(userId, best)) {
				continue;
			}
			if (pendingDuplicate(userId, best)) {
				continue;
			}
			suggestionRepository.save(new AiSuggestion(
					UUID.randomUUID(),
					userId,
					SuggestionKind.PREFERRED_WINDOW,
					"Preferred window for " + area.getTitle(),
					"You complete most of your %s work on %s %s–%s. Make it a preferred window?"
							.formatted(area.getTitle(), dayName(best.day()), best.start(), best.end()),
					"Based on %d sessions (%d%% of %s time)".formatted(
							entry.getValue().size(), Math.round(best.share() * 100), area.getTitle()),
					Map.of(
							"dayOfWeek", best.day(),
							"startTime", best.start().toString(),
							"endTime", best.end().toString(),
							"kind", AvailabilityKind.PREFERRED.name(),
							"areaId", area.getId().toString())));
		}

		return suggestionRepository.findAllByUserIdAndStatusOrderByCreatedAtDesc(userId, SuggestionStatus.NEW)
				.stream()
				.map(SuggestionResponse::from)
				.toList();
	}

	public SuggestionResponse acceptSuggestion(UUID userId, UUID id) {
		AiSuggestion suggestion = suggestionRepository.findByIdAndUserId(id, userId)
				.orElseThrow(() -> new SuggestionNotFoundException(id));
		if (suggestion.getStatus() != SuggestionStatus.NEW) {
			throw new ProposalNotPendingException("Suggestion is already " + suggestion.getStatus());
		}

		Map<String, Object> payload = suggestion.getPayload();
		int day = number(payload, "dayOfWeek");
		LocalTime start = LocalTime.parse(string(payload, "startTime"));
		LocalTime end = LocalTime.parse(string(payload, "endTime"));
		if (coveredByPreferredRule(userId, new Block(day, start, end, 0))) {
			throw new InvalidProposalException("A matching preferred window already exists");
		}

		AvailabilityRule rule = new AvailabilityRule(
				UUID.randomUUID(), userId, day, start, end,
				AvailabilityKind.PREFERRED, AvailabilitySource.DERIVED_FROM_BEHAVIOR);
		rule.update(null, null, null, null, true);
		ruleRepository.save(rule);

		suggestion.accept();
		suggestionRepository.save(suggestion);

		return SuggestionResponse.from(suggestion);
	}

	public SuggestionResponse rejectSuggestion(UUID userId, UUID id) {
		AiSuggestion suggestion = suggestionRepository.findByIdAndUserId(id, userId)
				.orElseThrow(() -> new SuggestionNotFoundException(id));
		if (suggestion.getStatus() != SuggestionStatus.NEW) {
			throw new ProposalNotPendingException("Suggestion is already " + suggestion.getStatus());
		}

		suggestion.reject();
		suggestionRepository.save(suggestion);

		return SuggestionResponse.from(suggestion);
	}

	private Block bestBlock(List<WorkSession> sessions, ZoneId zone) {
		if (sessions.size() < MIN_SESSIONS) {
			return null;
		}

		Map<Integer, int[]> minutesByDayHour = new HashMap<>();
		int total = 0;
		for (WorkSession session : sessions) {
			var start = session.getStartedAt().atZone(zone);
			int[] hours = minutesByDayHour.computeIfAbsent(start.getDayOfWeek().getValue(), key -> new int[24]);
			hours[start.getHour()] += session.getDurationMinutes();
			total += session.getDurationMinutes();
		}
		if (total == 0) {
			return null;
		}

		Block best = null;
		for (Map.Entry<Integer, int[]> day : minutesByDayHour.entrySet()) {
			for (int hour = 0; hour + BLOCK_HOURS <= 24; hour++) {
				int blockMinutes = 0;
				for (int offset = 0; offset < BLOCK_HOURS; offset++) {
					blockMinutes += day.getValue()[hour + offset];
				}
				double share = (double) blockMinutes / total;
				if (best == null || share > best.share()) {
					best = new Block(day.getKey(), LocalTime.of(hour, 0),
							LocalTime.of(hour + BLOCK_HOURS, 0), share);
				}
			}
		}
		return best;
	}

	private boolean coveredByPreferredRule(UUID userId, Block block) {
		return ruleRepository.findAllByUserIdAndDayOfWeekOrderByStartTimeAsc(userId, block.day()).stream()
				.filter(rule -> rule.isActive() && rule.getKind() == AvailabilityKind.PREFERRED)
				.anyMatch(rule -> overlapMinutes(rule.getStartTime(), rule.getEndTime(),
						block.start(), block.end()) >= 60);
	}

	private int overlapMinutes(LocalTime firstStart, LocalTime firstEnd,
			LocalTime secondStart, LocalTime secondEnd) {
		LocalTime latestStart = firstStart.isAfter(secondStart) ? firstStart : secondStart;
		LocalTime earliestEnd = firstEnd.isBefore(secondEnd) ? firstEnd : secondEnd;
		if (!earliestEnd.isAfter(latestStart)) {
			return 0;
		}
		return (int) java.time.Duration.between(latestStart, earliestEnd).toMinutes();
	}

	private boolean pendingDuplicate(UUID userId, Block block) {
		return suggestionRepository.findAllByUserIdAndStatusOrderByCreatedAtDesc(userId, SuggestionStatus.NEW)
				.stream()
				.filter(suggestion -> suggestion.getKind() == SuggestionKind.PREFERRED_WINDOW)
				.anyMatch(suggestion -> {
					Map<String, Object> payload = suggestion.getPayload();
					return number(payload, "dayOfWeek") == block.day()
							&& string(payload, "startTime").equals(block.start().toString())
							&& string(payload, "endTime").equals(block.end().toString());
				});
	}

	private int number(Map<String, Object> payload, String field) {
		Object value = payload.get(field);
		if (value instanceof Number number) {
			return number.intValue();
		}
		throw new InvalidProposalException("Suggestion payload is missing '" + field + "'");
	}

	private String string(Map<String, Object> payload, String field) {
		Object value = payload.get(field);
		if (value instanceof String text) {
			return text;
		}
		throw new InvalidProposalException("Suggestion payload is missing '" + field + "'");
	}

	private String dayName(int dayOfWeek) {
		return java.time.DayOfWeek.of(dayOfWeek).getDisplayName(TextStyle.FULL, Locale.ENGLISH);
	}

	private ZoneId userZone(UUID userId) {
		User user = userRepository.findById(userId)
				.orElseThrow(() -> new UserNotFoundException(userId));
		return ZoneId.of(user.getTimezone());
	}

	private record Block(int day, LocalTime start, LocalTime end, double share) {
	}
}
