package com.sikich.pps.shared.security;

import java.time.Duration;
import java.time.Instant;
import java.util.Base64;

import javax.crypto.spec.SecretKeySpec;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import com.nimbusds.jose.jwk.source.JWKSource;
import com.nimbusds.jose.proc.SecurityContext;

import com.sikich.pps.identity.user.User;

import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.stereotype.Service;

@Service
public class JwtTokenService {

	private static final String ISSUER = "pps-backend";
	private static final int MIN_SECRET_BYTES = 32;

	private final NimbusJwtEncoder encoder;
	private final JwtProperties properties;

	public JwtTokenService(JwtProperties properties) {
		byte[] keyBytes = decodeSecret(properties.getSecret());
		SecretKeySpec key = new SecretKeySpec(keyBytes, "HmacSHA256");
		JWKSource<SecurityContext> jwkSource = new ImmutableSecret<>(key);
		this.encoder = new NimbusJwtEncoder(jwkSource);
		this.properties = properties;
	}

	public String createAccessToken(User user) {
		Instant now = Instant.now();
		JwtClaimsSet claims = JwtClaimsSet.builder()
				.issuer(ISSUER)
				.subject(user.getId().toString())
				.issuedAt(now)
				.expiresAt(now.plus(properties.getAccessTokenTtl()))
				.build();
		JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();

		return encoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
	}

	public Duration accessTokenTtl() {
		return properties.getAccessTokenTtl();
	}

	private static byte[] decodeSecret(String secret) {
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
