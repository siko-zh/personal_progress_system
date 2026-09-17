package com.sikich.pps.shared.error;

public class InvalidRefreshTokenException extends RuntimeException {

	public InvalidRefreshTokenException() {
		super("Refresh token is invalid, expired or already used");
	}
}
