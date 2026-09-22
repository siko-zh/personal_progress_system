package com.sikich.pps.planning.task;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface TaskRepository extends JpaRepository<Task, UUID> {

	List<Task> findAllByUserIdOrderByCreatedAtDesc(UUID userId);

	List<Task> findAllByUserIdAndStatusOrderByCreatedAtDesc(UUID userId, TaskStatus status);

	List<Task> findAllByUserIdAndAreaIdOrderByCreatedAtDesc(UUID userId, UUID areaId);

	Optional<Task> findByIdAndUserId(UUID id, UUID userId);

	List<Task> findAllByUserIdAndScheduledStartBetweenOrderByScheduledStartAsc(UUID userId, Instant from, Instant to);

	List<Task> findAllByUserIdAndCompletedAtBetween(UUID userId, Instant from, Instant to);
}
