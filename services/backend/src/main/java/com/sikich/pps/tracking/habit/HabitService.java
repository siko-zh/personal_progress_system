package com.sikich.pps.tracking.habit;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.planning.area.AreaRepository;
import com.sikich.pps.planning.goal.GoalRepository;
import com.sikich.pps.tracking.habit.dto.CreateHabitRequest;
import com.sikich.pps.tracking.habit.dto.HabitResponse;
import com.sikich.pps.tracking.habit.dto.HabitRevisionResponse;
import com.sikich.pps.tracking.habit.dto.UpdateHabitRequest;

import tools.jackson.core.JacksonException;
import tools.jackson.databind.ObjectMapper;

@Service
@Transactional
public class HabitService {

	private final HabitRepository habitRepository;
	private final HabitRevisionRepository habitRevisionRepository;
	private final AreaRepository areaRepository;
	private final GoalRepository goalRepository;
	private final ObjectMapper objectMapper;

	public HabitService(HabitRepository habitRepository, HabitRevisionRepository habitRevisionRepository,
			AreaRepository areaRepository, GoalRepository goalRepository, ObjectMapper objectMapper) {
		this.habitRepository = habitRepository;
		this.habitRevisionRepository = habitRevisionRepository;
		this.areaRepository = areaRepository;
		this.goalRepository = goalRepository;
		this.objectMapper = objectMapper;
	}

	@Transactional(readOnly = true)
	public List<HabitResponse> listHabits(UUID userId, Boolean active, UUID areaId, UUID goalId) {
		List<Habit> habits;
		if (areaId != null) {
			requireAreaOfUser(areaId, userId);
			habits = habitRepository.findAllByUserIdAndAreaIdOrderByCreatedAtDesc(userId, areaId);
		}
		else if (goalId != null) {
			requireGoalOfUser(goalId, userId);
			habits = habitRepository.findAllByUserIdAndGoalIdOrderByCreatedAtDesc(userId, goalId);
		}
		else if (active != null) {
			habits = habitRepository.findAllByUserIdAndActiveOrderByCreatedAtDesc(userId, active);
		}
		else {
			habits = habitRepository.findAllByUserIdOrderByCreatedAtDesc(userId);
		}
		return habits.stream().map(HabitResponse::from).toList();
	}

	public HabitResponse createHabit(UUID userId, CreateHabitRequest request) {
		UUID areaId = request.areaId();
		if (areaId != null) {
			requireAreaOfUser(areaId, userId);
		}
		UUID goalId = request.goalId();
		if (goalId != null) {
			requireGoalOfUser(goalId, userId);
		}
		validateJson(request.frequencyConfig(), "frequencyConfig");
		validateJson(request.preferredTimeWindows(), "preferredTimeWindows");
		validateJson(request.avoidTimeWindows(), "avoidTimeWindows");

		try {
			Habit habit = new Habit(
					UUID.randomUUID(),
					userId,
					goalId,
					areaId,
					request.title().trim(),
					request.description(),
					request.measurementType(),
					request.frequencyType(),
					request.frequencyConfig(),
					request.normalTarget(),
					request.minimumTarget(),
					request.targetUnit(),
					request.preferredTimeWindows(),
					request.avoidTimeWindows(),
					request.priority());

			return HabitResponse.from(habitRepository.save(habit));
		}
		catch (IllegalArgumentException exception) {
			throw new InvalidHabitDataException(exception.getMessage());
		}
	}

	@Transactional(readOnly = true)
	public HabitResponse getHabit(UUID userId, UUID id) {
		return HabitResponse.from(habitRepository.findByIdAndUserId(id, userId)
				.orElseThrow(() -> new HabitNotFoundException(id)));
	}

	public HabitResponse updateHabit(UUID userId, UUID id, UpdateHabitRequest request, RevisionSource source) {
		Habit habit = habitRepository.findByIdAndUserId(id, userId)
				.orElseThrow(() -> new HabitNotFoundException(id));

		if (request.areaId() != null) {
			requireAreaOfUser(request.areaId(), userId);
		}
		if (request.goalId() != null) {
			requireGoalOfUser(request.goalId(), userId);
		}
		validateJson(request.frequencyConfig(), "frequencyConfig");
		validateJson(request.preferredTimeWindows(), "preferredTimeWindows");
		validateJson(request.avoidTimeWindows(), "avoidTimeWindows");

		Map<String, Object> before = snapshot(habit, request);
		try {
			habit.update(
					request.title() != null ? request.title().trim() : null,
					request.description(),
					request.goalId(),
					request.areaId(),
					request.measurementType(),
					request.frequencyType(),
					request.frequencyConfig(),
					request.normalTarget(),
					request.minimumTarget(),
					request.targetUnit(),
					request.preferredTimeWindows(),
					request.avoidTimeWindows(),
					request.priority(),
					request.active());
		}
		catch (IllegalArgumentException exception) {
			throw new InvalidHabitDataException(exception.getMessage());
		}
		Map<String, Object> after = snapshot(habit, request);
		recordRevision(habit.getId(), before, after, source);

		return HabitResponse.from(habitRepository.save(habit));
	}

	@Transactional(readOnly = true)
	public List<HabitRevisionResponse> listRevisions(UUID userId, UUID habitId) {
		habitRepository.findByIdAndUserId(habitId, userId)
				.orElseThrow(() -> new HabitNotFoundException(habitId));

		return habitRevisionRepository.findAllByHabitIdOrderByVersionAsc(habitId)
				.stream()
				.map(HabitRevisionResponse::from)
				.toList();
	}

	public void deleteHabit(UUID userId, UUID id, boolean hard) {
		Habit habit = habitRepository.findByIdAndUserId(id, userId)
				.orElseThrow(() -> new HabitNotFoundException(id));

		if (hard) {
			habitRepository.delete(habit);
		}
		else {
			habit.update(null, null, null, null, null, null, null, null, null, null, null, null, null, false);
			habitRepository.save(habit);
		}
	}

	private void requireAreaOfUser(UUID areaId, UUID userId) {
		areaRepository.findByIdAndUserId(areaId, userId)
				.orElseThrow(() -> new HabitNotFoundException(areaId));
	}

	private void requireGoalOfUser(UUID goalId, UUID userId) {
		goalRepository.findByIdAndUserId(goalId, userId)
				.orElseThrow(() -> new HabitNotFoundException(goalId));
	}

	private void recordRevision(UUID habitId, Map<String, Object> before, Map<String, Object> after,
			RevisionSource source) {
		Map<String, Object> previousValues = new LinkedHashMap<>();
		Map<String, Object> newValues = new LinkedHashMap<>();
		for (String field : before.keySet()) {
			if (!Objects.equals(before.get(field), after.get(field))) {
				previousValues.put(field, before.get(field));
				newValues.put(field, after.get(field));
			}
		}
		if (previousValues.isEmpty()) {
			return;
		}

		int version = habitRevisionRepository.findTopByHabitIdOrderByVersionDesc(habitId)
				.map(revision -> revision.getVersion() + 1)
				.orElse(1);

		habitRevisionRepository.save(new HabitRevision(
				UUID.randomUUID(),
				habitId,
				version,
				previousValues.keySet().stream().collect(Collectors.toList()),
				previousValues,
				newValues,
				source));
	}

	private Map<String, Object> snapshot(Habit habit, UpdateHabitRequest request) {
		Map<String, Object> values = new LinkedHashMap<>();
		if (request.title() != null) {
			values.put("title", habit.getTitle());
		}
		if (request.description() != null) {
			values.put("description", habit.getDescription());
		}
		if (request.goalId() != null) {
			values.put("goalId", stringify(habit.getGoalId()));
		}
		if (request.areaId() != null) {
			values.put("areaId", stringify(habit.getAreaId()));
		}
		if (request.measurementType() != null) {
			values.put("measurementType", habit.getMeasurementType().name());
		}
		if (request.frequencyType() != null) {
			values.put("frequencyType", habit.getFrequencyType().name());
		}
		if (request.frequencyConfig() != null) {
			values.put("frequencyConfig", habit.getFrequencyConfig());
		}
		if (request.normalTarget() != null) {
			values.put("normalTarget", habit.getNormalTarget());
		}
		if (request.minimumTarget() != null) {
			values.put("minimumTarget", habit.getMinimumTarget());
		}
		if (request.targetUnit() != null) {
			values.put("targetUnit", stringify(habit.getTargetUnit()));
		}
		if (request.preferredTimeWindows() != null) {
			values.put("preferredTimeWindows", habit.getPreferredTimeWindows());
		}
		if (request.avoidTimeWindows() != null) {
			values.put("avoidTimeWindows", habit.getAvoidTimeWindows());
		}
		if (request.priority() != null) {
			values.put("priority", habit.getPriority().name());
		}
		if (request.active() != null) {
			values.put("active", habit.isActive());
		}
		return values;
	}

	private String stringify(Object value) {
		return value == null ? null : value.toString();
	}

	private void validateJson(String value, String field) {
		if (value == null) {
			return;
		}
		try {
			objectMapper.readTree(value);
		}
		catch (JacksonException exception) {
			throw new InvalidHabitDataException("Field '" + field + "' must be valid JSON");
		}
	}
}
