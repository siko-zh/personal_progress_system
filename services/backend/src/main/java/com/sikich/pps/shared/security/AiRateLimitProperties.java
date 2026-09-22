package com.sikich.pps.shared.security;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app.ai.rate-limit")
public class AiRateLimitProperties {

	private int requestsPerHour = 60;

	public int getRequestsPerHour() {
		return requestsPerHour;
	}

	public void setRequestsPerHour(int requestsPerHour) {
		this.requestsPerHour = requestsPerHour;
	}
}
