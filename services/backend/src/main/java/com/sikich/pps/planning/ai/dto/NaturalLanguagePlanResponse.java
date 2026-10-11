package com.sikich.pps.planning.ai.dto;

import java.util.List;

public record NaturalLanguagePlanResponse(
		String interpretation,
		List<PlanProposalResponse> proposals,
		List<String> warnings) {
}
