package com.sikich.pps.tracking.habit;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.identity.user.User;
import com.sikich.pps.identity.user.UserRepository;
import com.sikich.pps.shared.error.UserNotFoundException;
import com.sikich.pps.tracking.habit.dto.HabitEntryRequest;
import com.sikich.pps.tracking.habit.dto.HabitEntryResponse;

@Service
@Transactional
public class HabitEntryService {

	private final HabitRepository habitRepository;
	private final HabitEntryRepository habitEntryRepository;
	private final UserRepository userRepository;

	public HabitEntryService(HabitRepository habitRepository, HabitEntryRepository habitEntryRepository,
			UserRepository userRepository) {
		this.habitRepository = habitRepository;
		this.habitEntryRepository = habitEntryRepository;
		this.userRepository = userRepository;
	}

	public HabitEntryResponse logEntry(UUID userId, UUID habitId, LocalDate localDate, HabitEntryRequest request) {
		Habit habit = habitRepository.findByIdAndUserId(habitId, userId)
				.orElseThrow(() -> new HabitNotFoundException(habitId));

		ZoneId zone = userZone(userId);
		if (localDate.isAfter(LocalDate.now(zone))) {
			throw new InvalidHabitEntryException("Entry date cannot be in the future");
		}

		validateAgainstHabit(habit, request);

		HabitEntry entry = habitEntryRepository.findByHabitIdAndLocalDate(habitId, localDate)
				.map(existing -> {
					existing.replaceWith(request.status(), request.value(), request.note(), request.skipReason());
					return existing;
				})
				.orElseGet(() -> new HabitEntry(
						UUID.randomUUID(), habitId, userId, localDate,
						request.status(), request.value(), request.note(), request.skipReason()));

		return HabitEntryResponse.from(habitEntryRepository.save(entry));
	}

	@Transactional(readOnly = true)
	public List<HabitEntryResponse> listEntries(UUID userId, UUID habitId, LocalDate from, LocalDate to) {
		habitRepository.findByIdAndUserId(habitId, userId)
				.orElseThrow(() -> new HabitNotFoundException(habitId));

		ZoneId zone = userZone(userId);
		LocalDate effectiveTo = to != null ? to : LocalDate.now(zone);
		LocalDate effectiveFrom = from != null ? from : effectiveTo.minusDays(29);
		if (effectiveFrom.isAfter(effectiveTo)) {
			throw new InvalidHabitEntryException("Range start cannot be after range end");
		}

		return habitEntryRepository
				.findAllByHabitIdAndLocalDateBetweenOrderByLocalDateAsc(habitId, effectiveFrom, effectiveTo)
				.stream()
				.map(HabitEntryResponse::from)
				.toList();
	}

	private void validateAgainstHabit(Habit habit, HabitEntryRequest request) {
		if (request.status() == HabitEntryStatus.SKIPPED) {
			if (request.skipReason() == null) {
				throw new InvalidHabitEntryException("Skip reason is required for a skipped entry");
			}
			if (request.value() != null) {
				throw new InvalidHabitEntryException("Value is not allowed for a skipped entry");
			}
			return;
		}

		if (request.skipReason() != null) {
			throw new InvalidHabitEntryException("Skip reason is only allowed for a skipped entry");
		}

		switch (habit.getMeasurementType()) {
			case TIME, COUNT -> validateMeasuredValue(habit, request);
			case BOOLEAN, OPTIONAL_RESULT -> {
				if (request.value() != null) {
					throw new InvalidHabitEntryException("Value is not allowed for this habit type");
				}
			}
		}
	}

	private void validateMeasuredValue(Habit habit, HabitEntryRequest request) {
		if (request.value() == null) {
			throw new InvalidHabitEntryException("Value is required for this habit type");
		}
		if (request.status() == HabitEntryStatus.DONE
				&& habit.getNormalTarget() != null
				&& request.value() < habit.getNormalTarget()) {
			throw new InvalidHabitEntryException("Value is below the normal target");
		}
		if (request.status() == HabitEntryStatus.MINIMUM) {
			if (habit.getMinimumTarget() == null) {
				throw new InvalidHabitEntryException("Habit has no minimum target");
			}
			if (request.value() < habit.getMinimumTarget()) {
				throw new InvalidHabitEntryException("Value is below the minimum target");
			}
		}
	}

	private ZoneId userZone(UUID userId) {
		User user = userRepository.findById(userId)
				.orElseThrow(() -> new UserNotFoundException(userId));
		return ZoneId.of(user.getTimezone());
	}
}
