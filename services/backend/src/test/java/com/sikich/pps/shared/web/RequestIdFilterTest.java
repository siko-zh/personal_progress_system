package com.sikich.pps.shared.web;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import com.sikich.pps.support.AbstractIntegrationTest;

@AutoConfigureMockMvc
class RequestIdFilterTest extends AbstractIntegrationTest {

	@Autowired
	private MockMvc mockMvc;

	@Test
	void responseContainsGeneratedRequestId() throws Exception {
		MvcResult result = mockMvc.perform(get("/actuator/health"))
				.andExpect(status().isOk())
				.andExpect(header().exists(RequestIdFilter.REQUEST_ID_HEADER))
				.andReturn();

		assertFalse(result.getResponse().getHeader(RequestIdFilter.REQUEST_ID_HEADER).isBlank());
	}

	@Test
	void propagatesClientRequestId() throws Exception {
		String requestId = "test-request-123";

		MvcResult result = mockMvc.perform(get("/actuator/health")
						.header(RequestIdFilter.REQUEST_ID_HEADER, requestId))
				.andExpect(status().isOk())
				.andReturn();

		assertEquals(requestId, result.getResponse().getHeader(RequestIdFilter.REQUEST_ID_HEADER));
	}
}
