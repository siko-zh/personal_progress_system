package com.sikich.pps.planning.ai;

import java.util.UUID;

public class ProposalNotFoundException extends RuntimeException {

	public ProposalNotFoundException(UUID id) {
		super("Plan proposal not found: " + id);
	}
}
