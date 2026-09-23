package com.sikich.pps.tracking.worksession.dto;

import java.util.UUID;

public record StartSessionRequest(UUID taskId, UUID habitId) {
}
