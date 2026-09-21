package com.sikich.pps.planning.availability;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface FixedCommitmentRepository extends JpaRepository<FixedCommitment, UUID> {

	List<FixedCommitment> findAllByUserIdOrderByDayOfWeekAscStartTimeAsc(UUID userId);

	Optional<FixedCommitment> findByIdAndUserId(UUID id, UUID userId);
}
