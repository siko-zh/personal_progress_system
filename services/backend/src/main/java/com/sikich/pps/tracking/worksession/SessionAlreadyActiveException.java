package com.sikich.pps.tracking.worksession;

public class SessionAlreadyActiveException extends RuntimeException {

	public SessionAlreadyActiveException() {
		super("A work session is already running");
	}
}
