package com.sikich.pps.shared.security;

import java.io.IOException;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import tools.jackson.databind.ObjectMapper;

import com.sikich.pps.shared.error.ApiError;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
public class AuthRateLimitFilter extends OncePerRequestFilter {

	private static final String AUTH_PATH_PREFIX = "/api/v1/auth/";
	private static final long WINDOW_MILLIS = 60_000L;

	private final AuthRateLimitProperties properties;
	private final ObjectMapper objectMapper;
	private final Map<String, Window> windows = new ConcurrentHashMap<>();

	public AuthRateLimitFilter(AuthRateLimitProperties properties, ObjectMapper objectMapper) {
		this.properties = properties;
		this.objectMapper = objectMapper;
	}

	@Override
	protected boolean shouldNotFilter(HttpServletRequest request) {
		return !request.getRequestURI().startsWith(AUTH_PATH_PREFIX);
	}

	@Override
	protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
			throws ServletException, IOException {
		Window window = windows.compute(clientIp(request), (key, existing) -> {
			long now = System.currentTimeMillis();
			if (existing == null || now - existing.startMillis() >= WINDOW_MILLIS) {
				return new Window(now, 1);
			}
			return new Window(existing.startMillis(), existing.count() + 1);
		});

		if (window.count() > properties.getRequestsPerMinute()) {
			long elapsed = System.currentTimeMillis() - window.startMillis();
			long retryAfterSeconds = Math.max(1, (WINDOW_MILLIS - elapsed + 999) / 1000);
			response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
			response.setHeader("Retry-After", String.valueOf(retryAfterSeconds));
			response.setContentType(MediaType.APPLICATION_JSON_VALUE);
			objectMapper.writeValue(response.getOutputStream(), ApiError.of("rate_limited", "Too many requests"));
			return;
		}

		chain.doFilter(request, response);
	}

	private String clientIp(HttpServletRequest request) {
		return request.getRemoteAddr();
	}

	private record Window(long startMillis, int count) {
	}
}
