package com.sikich.pps.identity.auth;

import java.time.Instant;

import com.sikich.pps.identity.user.User;
import com.sikich.pps.identity.user.UserRepository;
import com.sikich.pps.shared.error.InvalidRefreshTokenException;
import com.sikich.pps.shared.security.JwtTokenService;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class RefreshService {

	private final RefreshTokenRepository refreshTokenRepository;
	private final RefreshTokenService refreshTokenService;
	private final UserRepository userRepository;
	private final JwtTokenService jwtTokenService;

	public RefreshService(RefreshTokenRepository refreshTokenRepository, RefreshTokenService refreshTokenService,
			UserRepository userRepository, JwtTokenService jwtTokenService) {
		this.refreshTokenRepository = refreshTokenRepository;
		this.refreshTokenService = refreshTokenService;
		this.userRepository = userRepository;
		this.jwtTokenService = jwtTokenService;
	}

	@Transactional
	public TokenResponse refresh(RefreshRequest request) {
		RefreshToken current = refreshTokenRepository
				.findByTokenHash(RefreshTokenService.sha256Hex(request.refreshToken()))
				.orElseThrow(InvalidRefreshTokenException::new);

		if (current.getRevokedAt() != null) {
			refreshTokenService.revokeAllActiveForUser(current.getUserId());
			throw new InvalidRefreshTokenException();
		}

		if (current.getExpiresAt().isBefore(Instant.now())) {
			throw new InvalidRefreshTokenException();
		}

		User user = userRepository.findById(current.getUserId())
				.orElseThrow(InvalidRefreshTokenException::new);

		current.revoke();
		String newRefreshToken = refreshTokenService.issue(user);
		String accessToken = jwtTokenService.createAccessToken(user);

		return TokenResponse.of(accessToken, newRefreshToken, jwtTokenService.accessTokenTtl().toSeconds());
	}

	@Transactional
	public void logout(LogoutRequest request) {
		refreshTokenService.revoke(request.refreshToken());
	}
}
