package com.sikich.pps.identity.auth;

import java.time.DateTimeException;
import java.time.ZoneId;
import java.util.UUID;

import com.sikich.pps.identity.user.User;
import com.sikich.pps.identity.user.UserRepository;
import com.sikich.pps.shared.error.EmailAlreadyUsedException;
import com.sikich.pps.shared.error.InvalidTimezoneException;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class RegistrationService {

	private static final String DEFAULT_LOCALE = "en";

	private final UserRepository userRepository;
	private final PasswordEncoder passwordEncoder;

	public RegistrationService(UserRepository userRepository, PasswordEncoder passwordEncoder) {
		this.userRepository = userRepository;
		this.passwordEncoder = passwordEncoder;
	}

	@Transactional
	public UserResponse register(RegisterRequest request) {
		validateTimezone(request.timezone());

		String email = request.email().trim();
		if (userRepository.existsByEmailIgnoreCase(email)) {
			throw new EmailAlreadyUsedException(email);
		}

		User user = new User(
				UUID.randomUUID(),
				email,
				passwordEncoder.encode(request.password()),
				request.timezone(),
				resolveLocale(request.locale()));

		return UserResponse.from(userRepository.save(user));
	}

	private void validateTimezone(String timezone) {
		try {
			ZoneId.of(timezone);
		}
		catch (DateTimeException exception) {
			throw new InvalidTimezoneException(timezone);
		}
	}

	private String resolveLocale(String locale) {
		return locale == null || locale.isBlank() ? DEFAULT_LOCALE : locale;
	}
}
