package com.sikich.pps.tracking.habit;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface HabitRepository extends JpaRepository<Habit, UUID> {

	List<Habit> findAllByUserIdOrderByCreatedAtDesc(UUID userId);

	List<Habit> findAllByUserIdAndActiveOrderByCreatedAtDesc(UUID userId, boolean active);

	List<Habit> findAllByUserIdAndAreaIdOrderByCreatedAtDesc(UUID userId, UUID areaId);

	Optional<Habit> findByIdAndUserId(UUID id, UUID userId);
}
