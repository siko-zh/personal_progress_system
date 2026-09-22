package com.sikich.pps.planning.ai;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface AiSuggestionRepository extends JpaRepository<AiSuggestion, UUID> {

	List<AiSuggestion> findAllByUserIdAndStatusOrderByCreatedAtDesc(UUID userId, SuggestionStatus status);

	Optional<AiSuggestion> findByIdAndUserId(UUID id, UUID userId);
}
