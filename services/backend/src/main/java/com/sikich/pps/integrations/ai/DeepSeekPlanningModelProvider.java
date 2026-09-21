package com.sikich.pps.integrations.ai;

import java.util.List;
import java.util.Map;

import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@Component
public class DeepSeekPlanningModelProvider implements PlanningModelProvider {

	private final DeepSeekProperties properties;
	private final ObjectMapper objectMapper;
	private final RestClient restClient;

	public DeepSeekPlanningModelProvider(DeepSeekProperties properties, ObjectMapper objectMapper) {
		this.properties = properties;
		this.objectMapper = objectMapper;
		SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
		requestFactory.setConnectTimeout(properties.getConnectTimeout());
		requestFactory.setReadTimeout(properties.getReadTimeout());
		this.restClient = RestClient.builder()
				.baseUrl(properties.getBaseUrl())
				.requestFactory(requestFactory)
				.defaultHeader(HttpHeaders.CONTENT_TYPE, MediaType.APPLICATION_JSON_VALUE)
				.build();
	}

	@Override
	public String generateStructuredJson(String systemPrompt, String userInput) {
		if (properties.getApiKey() == null || properties.getApiKey().isBlank()) {
			throw new AiProviderException("AI provider is not configured");
		}

		Map<String, Object> requestBody = Map.of(
				"model", properties.getModel(),
				"stream", false,
				"temperature", properties.getTemperature(),
				"response_format", Map.of("type", "json_object"),
				"messages", List.of(
						Map.of("role", "system", "content", systemPrompt),
						Map.of("role", "user", "content", userInput)));

		String responseBody;
		try {
			responseBody = restClient.post()
					.uri("/chat/completions")
					.header(HttpHeaders.AUTHORIZATION, "Bearer " + properties.getApiKey())
					.body(requestBody)
					.retrieve()
					.body(String.class);
		}
		catch (RestClientException exception) {
			throw new AiProviderException("AI provider request failed", exception);
		}

		try {
			JsonNode root = objectMapper.readTree(responseBody);
			JsonNode content = root.path("choices").path(0).path("message").path("content");
			if (content.isMissingNode() || !content.isString()) {
				throw new AiProviderException("AI provider returned an unexpected response shape");
			}
			return content.asString().trim();
		}
		catch (AiProviderException exception) {
			throw exception;
		}
		catch (Exception exception) {
			throw new AiProviderException("AI provider returned an unreadable response", exception);
		}
	}
}
