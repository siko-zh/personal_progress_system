package com.sikich.pps.planning.ai.dto;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

import com.sikich.pps.planning.ai.AiSuggestion;
import com.sikich.pps.planning.ai.SuggestionKind;
import com.sikich.pps.planning.ai.SuggestionStatus;

public record SuggestionResponse(
		UUID id,
		SuggestionKind kind,
		String title,
		String description,
		String basis,
		Map<String, Object> payload,
		SuggestionStatus status,
		Instant createdAt) {

	public static SuggestionResponse from(AiSuggestion suggestion) {
		return new SuggestionResponse(
				suggestion.getId(),
				suggestion.getKind(),
				suggestion.getTitle(),
				suggestion.getDescription(),
				suggestion.getBasis(),
				suggestion.getPayload(),
				suggestion.getStatus(),
				suggestion.getCreatedAt());
	}
}
