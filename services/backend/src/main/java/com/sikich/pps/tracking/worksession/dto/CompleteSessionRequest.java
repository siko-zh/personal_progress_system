package com.sikich.pps.tracking.worksession.dto;

import jakarta.validation.constraints.Size;

public record CompleteSessionRequest(
		@Size(max = 2000) String resultNote,
		Boolean completeTask) {
}
