package com.sikich.pps.shared.security;

import java.time.Duration;
import java.util.Base64;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app.security.jwt")
public class JwtProperties {

	private static final int MIN_SECRET_BYTES = 32;

	private String secret = "";

	private Duration accessTokenTtl = Duration.ofMinutes(15);

	private Duration refreshTokenTtl = Duration.ofDays(30);

	public String getSecret() {
		return secret;
	}

	public void setSecret(String secret) {
		this.secret = secret;
	}

	public Duration getAccessTokenTtl() {
		return accessTokenTtl;
	}

	public void setAccessTokenTtl(Duration accessTokenTtl) {
		this.accessTokenTtl = accessTokenTtl;
	}

	public Duration getRefreshTokenTtl() {
		return refreshTokenTtl;
	}

	public void setRefreshTokenTtl(Duration refreshTokenTtl) {
		this.refreshTokenTtl = refreshTokenTtl;
	}

	public byte[] decodedSecret() {
		byte[] keyBytes;
		try {
			keyBytes = Base64.getDecoder().decode(secret);
		}
		catch (IllegalArgumentException exception) {
			throw new IllegalStateException("app.security.jwt.secret must be base64 encoded", exception);
		}
		if (keyBytes.length < MIN_SECRET_BYTES) {
			throw new IllegalStateException("app.security.jwt.secret must be at least 32 bytes (base64)");
		}
		return keyBytes;
	}
}
