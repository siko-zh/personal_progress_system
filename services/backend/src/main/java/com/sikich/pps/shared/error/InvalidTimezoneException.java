package com.sikich.pps.shared.error;

public class InvalidTimezoneException extends RuntimeException {

	public InvalidTimezoneException(String timezone) {
		super("Unknown timezone: " + timezone);
	}
}
