package com.sikich.pps.planning.ai;

import java.util.UUID;

public class SuggestionNotFoundException extends RuntimeException {

	public SuggestionNotFoundException(UUID id) {
		super("Suggestion not found: " + id);
	}
}
