package com.sikich.pps.identity.auth;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.RequestBuilder;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.identity.user.User;
import com.sikich.pps.identity.user.UserRepository;
import com.sikich.pps.support.AbstractIntegrationTest;

@AutoConfigureMockMvc
@Transactional
class RegistrationApiTest extends AbstractIntegrationTest {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private PasswordEncoder passwordEncoder;

	@Test
	void registerCreatesUserWithHashedPassword() throws Exception {
		String email = uniqueEmail();

		mockMvc.perform(register(email, "password123"))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.id").exists())
				.andExpect(jsonPath("$.email").value(email))
				.andExpect(jsonPath("$.timezone").value("Europe/Prague"))
				.andExpect(jsonPath("$.locale").value("ru"))
				.andExpect(jsonPath("$.passwordHash").doesNotExist());

		User user = userRepository.findByEmailIgnoreCase(email).orElseThrow();
		assertNotEquals("password123", user.getPasswordHash());
		assertTrue(passwordEncoder.matches("password123", user.getPasswordHash()));
	}

	@Test
	void registerDefaultsLocaleWhenMissing() throws Exception {
		String email = uniqueEmail();
		String payload = """
				{"email":"%s","password":"password123","timezone":"Europe/Prague"}
				""".formatted(email);

		mockMvc.perform(post("/api/v1/auth/register")
				.contentType(MediaType.APPLICATION_JSON)
				.content(payload))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.locale").value("en"));
	}

	@Test
	void rejectsShortPassword() throws Exception {
		mockMvc.perform(register(uniqueEmail(), "short"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("validation_failed"))
				.andExpect(jsonPath("$.fieldErrors.password").exists());
	}

	@Test
	void rejectsInvalidEmail() throws Exception {
		mockMvc.perform(register("not-an-email", "password123"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fieldErrors.email").exists());
	}

	@Test
	void rejectsInvalidTimezone() throws Exception {
		String payload = """
				{"email":"%s","password":"password123","timezone":"Mars/Olympus"}
				""".formatted(uniqueEmail());

		mockMvc.perform(post("/api/v1/auth/register")
				.contentType(MediaType.APPLICATION_JSON)
				.content(payload))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("invalid_timezone"));
	}

	@Test
	void rejectsDuplicateEmailIgnoringCase() throws Exception {
		String email = uniqueEmail();
		mockMvc.perform(register(email, "password123")).andExpect(status().isCreated());

		mockMvc.perform(register(email.toUpperCase(), "password456"))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.code").value("email_already_used"));
	}

	private RequestBuilder register(String email, String password) {
		String payload = """
				{"email":"%s","password":"%s","timezone":"Europe/Prague","locale":"ru"}
				""".formatted(email, password);
		return post("/api/v1/auth/register")
				.contentType(MediaType.APPLICATION_JSON)
				.content(payload);
	}

	private String uniqueEmail() {
		return "user-" + UUID.randomUUID() + "@example.com";
	}
}
