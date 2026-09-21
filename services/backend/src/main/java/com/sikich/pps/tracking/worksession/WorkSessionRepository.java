package com.sikich.pps.tracking.worksession;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface WorkSessionRepository extends JpaRepository<WorkSession, UUID> {

	Optional<WorkSession> findByUserIdAndStatus(UUID userId, CompletionStatus status);

	Optional<WorkSession> findByIdAndUserId(UUID id, UUID userId);

	List<WorkSession> findAllByUserIdOrderByStartedAtDesc(UUID userId);

	List<WorkSession> findAllByUserIdAndStartedAtBetweenOrderByStartedAtAsc(
			UUID userId, Instant from, Instant to);

	List<WorkSession> findAllByUserIdAndTaskIdOrderByStartedAtDesc(UUID userId, UUID taskId);
}
