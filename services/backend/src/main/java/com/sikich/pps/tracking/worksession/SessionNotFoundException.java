package com.sikich.pps.tracking.worksession;

import java.util.UUID;

public class SessionNotFoundException extends RuntimeException {

	public SessionNotFoundException(UUID id) {
		super("Work session not found: " + id);
	}
}
