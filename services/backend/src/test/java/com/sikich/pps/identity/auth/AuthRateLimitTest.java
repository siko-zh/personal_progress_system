package com.sikich.pps.identity.auth;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.RequestBuilder;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.support.AbstractIntegrationTest;

@AutoConfigureMockMvc
@Transactional
@TestPropertySource(properties = "app.auth.rate-limit.requests-per-minute=3")
class AuthRateLimitTest extends AbstractIntegrationTest {

	@Autowired
	private MockMvc mockMvc;

	@Test
	void returnsTooManyRequestsAboveLimit() throws Exception {
		for (int i = 0; i < 3; i++) {
			mockMvc.perform(register(uniqueEmail()))
					.andExpect(status().isCreated());
		}

		mockMvc.perform(register(uniqueEmail()))
				.andExpect(status().isTooManyRequests())
				.andExpect(header().exists("Retry-After"))
				.andExpect(jsonPath("$.code").value("rate_limited"));
	}

	private RequestBuilder register(String email) {
		String payload = """
				{"email":"%s","password":"password123","timezone":"Europe/Prague","locale":"ru"}
				""".formatted(email);
		return post("/api/v1/auth/register")
				.contentType(MediaType.APPLICATION_JSON)
				.content(payload);
	}

	private String uniqueEmail() {
		return "user-" + UUID.randomUUID() + "@example.com";
	}
}
