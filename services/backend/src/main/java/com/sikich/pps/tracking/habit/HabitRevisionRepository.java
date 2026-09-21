package com.sikich.pps.tracking.habit;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface HabitRevisionRepository extends JpaRepository<HabitRevision, UUID> {

	List<HabitRevision> findAllByHabitIdOrderByVersionAsc(UUID habitId);

	Optional<HabitRevision> findTopByHabitIdOrderByVersionDesc(UUID habitId);
}
