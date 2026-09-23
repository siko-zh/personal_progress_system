package com.sikich.pps.analytics.pattern;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.analytics.pattern.dto.PatternResponse;
import com.sikich.pps.identity.user.User;
import com.sikich.pps.identity.user.UserRepository;
import com.sikich.pps.planning.task.TaskRepository;
import com.sikich.pps.shared.error.UserNotFoundException;
import com.sikich.pps.tracking.worksession.CompletionStatus;
import com.sikich.pps.tracking.worksession.WorkSession;
import com.sikich.pps.tracking.worksession.WorkSessionRepository;

@Service
@Transactional(readOnly = true)
public class PatternService {

	static final int PERIOD_DAYS = 56;
	static final int MIN_OBSERVATIONS = 10;
	static final double MIN_EFFECT_PERCENT = 15.0;

	private final UserRepository userRepository;
	private final WorkSessionRepository workSessionRepository;
	private final TaskRepository taskRepository;

	public PatternService(UserRepository userRepository, WorkSessionRepository workSessionRepository,
			TaskRepository taskRepository) {
		this.userRepository = userRepository;
		this.workSessionRepository = workSessionRepository;
		this.taskRepository = taskRepository;
	}

	public List<PatternResponse> detectPatterns(UUID userId) {
		User user = userRepository.findById(userId)
				.orElseThrow(() -> new UserNotFoundException(userId));
		ZoneId zone = ZoneId.of(user.getTimezone());
		LocalDate today = LocalDate.now(zone);
		LocalDate from = today.minusDays(PERIOD_DAYS - 1);
		Instant fromInstant = from.atStartOfDay(zone).toInstant();
		Instant toInstant = today.plusDays(1).atStartOfDay(zone).toInstant();

		List<WorkSession> sessions = workSessionRepository
				.findAllByUserIdAndStartedAtBetweenOrderByStartedAtAsc(userId, fromInstant, toInstant);

		Map<UUID, UUID> taskAreas = new HashMap<>();
		taskRepository.findAllByUserIdOrderByCreatedAtDesc(userId)
				.forEach(task -> taskAreas.put(task.getId(), task.getAreaId()));

		List<PatternResponse> patterns = new ArrayList<>();
		patterns.addAll(weekdayPatterns(sessions, zone));
		patterns.addAll(daypartPatterns(sessions, zone));
		patterns.addAll(areaPatterns(sessions, taskAreas));
		return patterns;
	}

	private List<PatternResponse> weekdayPatterns(List<WorkSession> sessions, ZoneId zone) {
		Map<Integer, List<Integer>> minutesByWeekday = new HashMap<>();
		for (WorkSession session : completed(sessions)) {
			int weekday = session.getStartedAt().atZone(zone).getDayOfWeek().getValue();
			minutesByWeekday.computeIfAbsent(weekday, key -> new ArrayList<>())
					.add(session.getDurationMinutes());
		}

		List<PatternResponse> patterns = new ArrayList<>();
		for (Map.Entry<Integer, List<Integer>> entry : minutesByWeekday.entrySet()) {
			List<Integer> rest = new ArrayList<>();
			for (Map.Entry<Integer, List<Integer>> other : minutesByWeekday.entrySet()) {
				if (!other.getKey().equals(entry.getKey())) {
					rest.addAll(other.getValue());
				}
			}
			meanComparison(
					patterns,
					"work_minutes",
					"weekday_" + java.time.DayOfWeek.of(entry.getKey()).name(),
					"other_weekdays",
					entry.getValue(),
					rest);
		}
		return patterns;
	}

	private List<PatternResponse> daypartPatterns(List<WorkSession> sessions, ZoneId zone) {
		Map<String, List<Boolean>> completedByDaypart = new HashMap<>();
		for (WorkSession session : finished(sessions)) {
			String daypart = "daypart_" + daypartOf(session.getStartedAt().atZone(zone).toLocalTime());
			completedByDaypart.computeIfAbsent(daypart, key -> new ArrayList<>())
					.add(session.getStatus() == CompletionStatus.COMPLETED);
		}
		return rateComparisons(completedByDaypart, "completion_rate", "other_dayparts");
	}

	private List<PatternResponse> areaPatterns(List<WorkSession> sessions, Map<UUID, UUID> taskAreas) {
		Map<UUID, List<Boolean>> completedByArea = new HashMap<>();
		for (WorkSession session : finished(sessions)) {
			UUID areaId = session.getTaskId() == null ? null : taskAreas.get(session.getTaskId());
			if (areaId == null) {
				continue;
			}
			completedByArea.computeIfAbsent(areaId, key -> new ArrayList<>())
					.add(session.getStatus() == CompletionStatus.COMPLETED);
		}

		List<PatternResponse> patterns = new ArrayList<>();
		for (Map.Entry<UUID, List<Boolean>> entry : completedByArea.entrySet()) {
			List<Boolean> rest = new ArrayList<>();
			for (Map.Entry<UUID, List<Boolean>> other : completedByArea.entrySet()) {
				if (!other.getKey().equals(entry.getKey())) {
					rest.addAll(other.getValue());
				}
			}
			rateComparison(
					patterns,
					"completion_rate",
					"area_" + entry.getKey(),
					"other_areas",
					entry.getValue(),
					rest);
		}
		return patterns;
	}

	private List<PatternResponse> rateComparisons(Map<String, List<Boolean>> groups, String metric,
			String comparison) {
		List<PatternResponse> patterns = new ArrayList<>();
		for (Map.Entry<String, List<Boolean>> entry : groups.entrySet()) {
			List<Boolean> rest = new ArrayList<>();
			for (Map.Entry<String, List<Boolean>> other : groups.entrySet()) {
				if (!other.getKey().equals(entry.getKey())) {
					rest.addAll(other.getValue());
				}
			}
			rateComparison(patterns, metric, entry.getKey(), comparison, entry.getValue(), rest);
		}
		return patterns;
	}

	private void meanComparison(List<PatternResponse> patterns, String metric, String condition,
			String comparison, List<Integer> group, List<Integer> baseline) {
		if (group.size() < MIN_OBSERVATIONS || baseline.isEmpty()) {
			return;
		}
		double baselineMean = mean(baseline);
		if (baselineMean == 0) {
			return;
		}
		double difference = (mean(group) - baselineMean) * 100.0 / baselineMean;
		emit(patterns, metric, condition, comparison, group.size(), difference);
	}

	private void rateComparison(List<PatternResponse> patterns, String metric, String condition,
			String comparison, List<Boolean> group, List<Boolean> baseline) {
		if (group.size() < MIN_OBSERVATIONS || baseline.isEmpty()) {
			return;
		}
		double baselineRate = rate(baseline);
		if (baselineRate == 0) {
			return;
		}
		double difference = (rate(group) - baselineRate) * 100.0 / baselineRate;
		emit(patterns, metric, condition, comparison, group.size(), difference);
	}

	private void emit(List<PatternResponse> patterns, String metric, String condition, String comparison,
			int observations, double difference) {
		if (Math.abs(difference) < MIN_EFFECT_PERCENT) {
			return;
		}
		patterns.add(new PatternResponse(
				metric, condition, comparison, observations, PERIOD_DAYS,
				Math.round(difference * 10.0) / 10.0, PatternResponse.observedAssociation()));
	}

	private double mean(List<Integer> values) {
		return values.stream().mapToInt(Integer::intValue).average().orElse(0.0);
	}

	private double rate(List<Boolean> values) {
		return values.stream().filter(done -> done).count() / (double) values.size();
	}

	private String daypartOf(LocalTime time) {
		int hour = time.getHour();
		if (hour >= 5 && hour < 12) {
			return "MORNING";
		}
		if (hour >= 12 && hour < 18) {
			return "AFTERNOON";
		}
		if (hour >= 18 && hour < 24) {
			return "EVENING";
		}
		return "NIGHT";
	}

	private List<WorkSession> completed(List<WorkSession> sessions) {
		return sessions.stream()
				.filter(session -> session.getStatus() == CompletionStatus.COMPLETED
						&& session.getDurationMinutes() != null)
				.toList();
	}

	private List<WorkSession> finished(List<WorkSession> sessions) {
		return sessions.stream()
				.filter(session -> session.getStatus() == CompletionStatus.COMPLETED
						|| session.getStatus() == CompletionStatus.ABANDONED)
				.toList();
	}
}
