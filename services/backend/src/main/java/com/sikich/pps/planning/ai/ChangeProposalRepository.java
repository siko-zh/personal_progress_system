package com.sikich.pps.planning.ai;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface ChangeProposalRepository extends JpaRepository<ChangeProposal, UUID> {

	List<ChangeProposal> findAllByUserIdOrderByCreatedAtDesc(UUID userId);

	Optional<ChangeProposal> findByIdAndUserId(UUID id, UUID userId);
}
