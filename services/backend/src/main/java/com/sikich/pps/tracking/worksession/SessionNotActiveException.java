package com.sikich.pps.tracking.worksession;

import java.util.UUID;

public class SessionNotActiveException extends RuntimeException {

	public SessionNotActiveException(UUID id) {
		super("Work session is not running: " + id);
	}
}
