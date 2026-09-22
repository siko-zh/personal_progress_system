package com.sikich.pps.planning.ai;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface PlanProposalRepository extends JpaRepository<PlanProposal, UUID> {

	List<PlanProposal> findAllByUserIdOrderByCreatedAtDesc(UUID userId);

	List<PlanProposal> findAllByUserIdAndStatusOrderByCreatedAtDesc(UUID userId, ProposalStatus status);

	Optional<PlanProposal> findByIdAndUserId(UUID id, UUID userId);
}
