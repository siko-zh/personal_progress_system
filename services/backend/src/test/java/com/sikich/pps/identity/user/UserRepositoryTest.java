package com.sikich.pps.identity.user;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Instant;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.support.AbstractIntegrationTest;

@Transactional
class UserRepositoryTest extends AbstractIntegrationTest {

	@Autowired
	private UserRepository userRepository;

	@Test
	void savesAndFindsUser() {
		User user = newUser("serik@example.com");
		userRepository.saveAndFlush(user);

		User found = userRepository.findById(user.getId()).orElseThrow();

		assertEquals("serik@example.com", found.getEmail());
		assertEquals("Europe/Prague", found.getTimezone());
		assertTrue(found.getCreatedAt().isBefore(Instant.now().plusSeconds(1)));
	}

	@Test
	void findsByEmailIgnoringCase() {
		userRepository.saveAndFlush(newUser("Serik@Example.com"));

		assertTrue(userRepository.findByEmailIgnoreCase("serik@example.com").isPresent());
		assertTrue(userRepository.existsByEmailIgnoreCase("SERIK@EXAMPLE.COM"));
		assertFalse(userRepository.existsByEmailIgnoreCase("other@example.com"));
	}

	@Test
	void rejectsDuplicateEmailIgnoringCase() {
		userRepository.saveAndFlush(newUser("serik@example.com"));

		User duplicate = newUser("SERIK@example.com");

		assertThrows(DataIntegrityViolationException.class, () -> userRepository.saveAndFlush(duplicate));
	}

	private User newUser(String email) {
		return new User(UUID.randomUUID(), email, "hash", "Europe/Prague", "ru");
	}
}
