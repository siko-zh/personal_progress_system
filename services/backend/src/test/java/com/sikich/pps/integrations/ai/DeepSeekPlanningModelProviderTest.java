package com.sikich.pps.integrations.ai;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;

import com.sun.net.httpserver.HttpServer;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import tools.jackson.databind.ObjectMapper;

class DeepSeekPlanningModelProviderTest {

	private HttpServer stub;
	private int statusToReturn = 200;
	private String bodyToReturn = """
			{"choices":[{"message":{"content":"{\\"title\\":\\"Spring Boot\\"}"}}]}
			""";
	private String lastRequestBody;

	@BeforeEach
	void startStub() throws IOException {
		stub = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
		stub.createContext("/chat/completions", exchange -> {
			lastRequestBody = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
			byte[] response = bodyToReturn.getBytes(StandardCharsets.UTF_8);
			exchange.getResponseHeaders().add("Content-Type", "application/json");
			exchange.sendResponseHeaders(statusToReturn, response.length);
			try (OutputStream output = exchange.getResponseBody()) {
				output.write(response);
			}
		});
		stub.start();
	}

	@AfterEach
	void stopStub() {
		stub.stop(0);
	}

	@Test
	void returnsContentFromProviderResponse() {
		PlanningModelProvider provider = providerWithKey("test-key");

		String result = provider.generateStructuredJson("system", "user text");

		assertEquals("{\"title\":\"Spring Boot\"}", result);
		assertTrue(lastRequestBody.contains("\"model\":\"deepseek-chat\""));
		assertTrue(lastRequestBody.contains("\"response_format\":{\"type\":\"json_object\"}"));
		assertTrue(lastRequestBody.contains("user text"));
	}

	@Test
	void failsWhenApiKeyIsMissing() {
		PlanningModelProvider provider = providerWithKey("");

		assertThrows(AiProviderException.class,
				() -> provider.generateStructuredJson("system", "user text"));
	}

	@Test
	void failsOnProviderErrorStatus() {
		statusToReturn = 500;
		bodyToReturn = "{\"error\":\"overloaded\"}";
		PlanningModelProvider provider = providerWithKey("test-key");

		assertThrows(AiProviderException.class,
				() -> provider.generateStructuredJson("system", "user text"));
	}

	@Test
	void failsOnUnexpectedResponseShape() {
		bodyToReturn = "{\"unexpected\":true}";
		PlanningModelProvider provider = providerWithKey("test-key");

		assertThrows(AiProviderException.class,
				() -> provider.generateStructuredJson("system", "user text"));
	}

	@Test
	void failsOnUnreadableResponse() {
		bodyToReturn = "not json at all {{{";
		PlanningModelProvider provider = providerWithKey("test-key");

		assertThrows(AiProviderException.class,
				() -> provider.generateStructuredJson("system", "user text"));
	}

	private PlanningModelProvider providerWithKey(String apiKey) {
		DeepSeekProperties properties = new DeepSeekProperties();
		properties.setBaseUrl("http://127.0.0.1:" + stub.getAddress().getPort());
		properties.setApiKey(apiKey);
		return new DeepSeekPlanningModelProvider(properties, new ObjectMapper());
	}
}
