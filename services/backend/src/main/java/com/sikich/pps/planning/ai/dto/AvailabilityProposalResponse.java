package com.sikich.pps.planning.ai.dto;

import java.util.List;

public record AvailabilityProposalResponse(
		List<ProposedWindow> available,
		List<ProposedWindow> preferred,
		List<ProposedWindow> avoid,
		List<ProposedWindow> fixed,
		List<String> constraints,
		List<String> warnings) {
}
