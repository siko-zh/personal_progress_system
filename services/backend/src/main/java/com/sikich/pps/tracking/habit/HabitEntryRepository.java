package com.sikich.pps.tracking.habit;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface HabitEntryRepository extends JpaRepository<HabitEntry, UUID> {

	Optional<HabitEntry> findByHabitIdAndLocalDate(UUID habitId, LocalDate localDate);

	List<HabitEntry> findAllByHabitIdAndLocalDateBetweenOrderByLocalDateAsc(
			UUID habitId, LocalDate from, LocalDate to);

	List<HabitEntry> findAllByUserIdAndLocalDateBetweenOrderByLocalDateAsc(
			UUID userId, LocalDate from, LocalDate to);
}
