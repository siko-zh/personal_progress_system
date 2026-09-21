package com.sikich.pps.tracking.habit;

import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.planning.area.AreaRepository;
import com.sikich.pps.tracking.habit.dto.CreateHabitRequest;
import com.sikich.pps.tracking.habit.dto.HabitResponse;
import com.sikich.pps.tracking.habit.dto.UpdateHabitRequest;

import tools.jackson.core.JacksonException;
import tools.jackson.databind.ObjectMapper;

@Service
@Transactional
public class HabitService {

	private final HabitRepository habitRepository;
	private final AreaRepository areaRepository;
	private final ObjectMapper objectMapper;

	public HabitService(HabitRepository habitRepository, AreaRepository areaRepository,
			ObjectMapper objectMapper) {
		this.habitRepository = habitRepository;
		this.areaRepository = areaRepository;
		this.objectMapper = objectMapper;
	}

	@Transactional(readOnly = true)
	public List<HabitResponse> listHabits(UUID userId, Boolean active, UUID areaId) {
		List<Habit> habits;
		if (areaId != null) {
			requireAreaOfUser(areaId, userId);
			habits = habitRepository.findAllByUserIdAndAreaIdOrderByCreatedAtDesc(userId, areaId);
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
		validateJson(request.frequencyConfig(), "frequencyConfig");
		validateJson(request.preferredTimeWindows(), "preferredTimeWindows");
		validateJson(request.avoidTimeWindows(), "avoidTimeWindows");

		try {
			Habit habit = new Habit(
					UUID.randomUUID(),
					userId,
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

	public HabitResponse updateHabit(UUID userId, UUID id, UpdateHabitRequest request) {
		Habit habit = habitRepository.findByIdAndUserId(id, userId)
				.orElseThrow(() -> new HabitNotFoundException(id));

		if (request.areaId() != null) {
			requireAreaOfUser(request.areaId(), userId);
		}
		validateJson(request.frequencyConfig(), "frequencyConfig");
		validateJson(request.preferredTimeWindows(), "preferredTimeWindows");
		validateJson(request.avoidTimeWindows(), "avoidTimeWindows");

		try {
			habit.update(
					request.title() != null ? request.title().trim() : null,
					request.description(),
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

		return HabitResponse.from(habitRepository.save(habit));
	}

	public void deleteHabit(UUID userId, UUID id, boolean hard) {
		Habit habit = habitRepository.findByIdAndUserId(id, userId)
				.orElseThrow(() -> new HabitNotFoundException(id));

		if (hard) {
			habitRepository.delete(habit);
		}
		else {
			habit.update(null, null, null, null, null, null, null, null, null, null, null, null, false);
			habitRepository.save(habit);
		}
	}

	private void requireAreaOfUser(UUID areaId, UUID userId) {
		areaRepository.findByIdAndUserId(areaId, userId)
				.orElseThrow(() -> new HabitNotFoundException(areaId));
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
