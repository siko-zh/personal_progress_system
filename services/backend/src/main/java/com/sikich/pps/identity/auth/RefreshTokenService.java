package com.sikich.pps.identity.auth;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.UUID;

import com.sikich.pps.identity.user.User;
import com.sikich.pps.shared.security.JwtProperties;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class RefreshTokenService {

	private static final int TOKEN_BYTES = 48;
	private static final SecureRandom RANDOM = new SecureRandom();

	private final RefreshTokenRepository refreshTokenRepository;
	private final JwtProperties jwtProperties;

	public RefreshTokenService(RefreshTokenRepository refreshTokenRepository, JwtProperties jwtProperties) {
		this.refreshTokenRepository = refreshTokenRepository;
		this.jwtProperties = jwtProperties;
	}

	@Transactional
	public String issue(User user) {
		String rawToken = generateRawToken();
		RefreshToken token = new RefreshToken(
				UUID.randomUUID(),
				user.getId(),
				sha256Hex(rawToken),
				Instant.now().plus(jwtProperties.getRefreshTokenTtl()));

		refreshTokenRepository.save(token);

		return rawToken;
	}

	@Transactional
	public void revoke(String rawToken) {
		refreshTokenRepository.findByTokenHash(sha256Hex(rawToken))
				.filter(token -> token.getRevokedAt() == null)
				.ifPresent(RefreshToken::revoke);
	}

	@Transactional(propagation = Propagation.REQUIRES_NEW)
	public int revokeAllActiveForUser(UUID userId) {
		return refreshTokenRepository.revokeAllActiveByUserId(userId, Instant.now());
	}

	static String sha256Hex(String value) {
		try {
			MessageDigest digest = MessageDigest.getInstance("SHA-256");
			return HexFormat.of().formatHex(digest.digest(value.getBytes(StandardCharsets.UTF_8)));
		}
		catch (NoSuchAlgorithmException exception) {
			throw new IllegalStateException("SHA-256 is not available", exception);
		}
	}

	private String generateRawToken() {
		byte[] bytes = new byte[TOKEN_BYTES];
		RANDOM.nextBytes(bytes);
		return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
	}
}
