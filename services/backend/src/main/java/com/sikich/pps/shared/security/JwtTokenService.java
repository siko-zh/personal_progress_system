package com.sikich.pps.shared.security;

import java.time.Duration;
import java.time.Instant;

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

	private final NimbusJwtEncoder encoder;
	private final JwtProperties properties;

	public JwtTokenService(JwtProperties properties) {
		SecretKeySpec key = new SecretKeySpec(properties.decodedSecret(), "HmacSHA256");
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
}
