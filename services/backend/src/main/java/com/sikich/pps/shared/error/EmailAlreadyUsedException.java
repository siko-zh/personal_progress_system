package com.sikich.pps.shared.error;

public class EmailAlreadyUsedException extends RuntimeException {

	public EmailAlreadyUsedException(String email) {
		super("Email is already registered: " + email);
	}
}
