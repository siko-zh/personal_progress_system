package com.sikich.pps.planning.ai;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "ai_suggestions")
public class AiSuggestion {

	@Id
	private UUID id;

	@Column(name = "user_id", nullable = false)
	private UUID userId;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false)
	private SuggestionKind kind;

	@Column(nullable = false)
	private String title;

	@Column(nullable = false)
	private String description;

	@Column(nullable = false)
	private String basis;

	@JdbcTypeCode(SqlTypes.JSON)
	@Column(nullable = false, columnDefinition = "jsonb")
	private Map<String, Object> payload;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false)
	private SuggestionStatus status;

	@Column(name = "created_at", nullable = false)
	private Instant createdAt;

	protected AiSuggestion() {
	}

	public AiSuggestion(UUID id, UUID userId, SuggestionKind kind, String title, String description,
			String basis, Map<String, Object> payload) {
		this.id = id;
		this.userId = userId;
		this.kind = kind;
		this.title = title;
		this.description = description;
		this.basis = basis;
		this.payload = Map.copyOf(payload);
		this.status = SuggestionStatus.NEW;
		this.createdAt = Instant.now();
	}

	public void accept() {
		this.status = SuggestionStatus.ACCEPTED;
	}

	public void reject() {
		this.status = SuggestionStatus.REJECTED;
	}

	public UUID getId() {
		return id;
	}

	public UUID getUserId() {
		return userId;
	}

	public SuggestionKind getKind() {
		return kind;
	}

	public String getTitle() {
		return title;
	}

	public String getDescription() {
		return description;
	}

	public String getBasis() {
		return basis;
	}

	public Map<String, Object> getPayload() {
		return payload;
	}

	public SuggestionStatus getStatus() {
		return status;
	}

	public Instant getCreatedAt() {
		return createdAt;
	}

	@Override
	public boolean equals(Object other) {
		if (this == other) {
			return true;
		}
		if (!(other instanceof AiSuggestion suggestion)) {
			return false;
		}
		return id != null && id.equals(suggestion.id);
	}

	@Override
	public int hashCode() {
		return id == null ? 0 : id.hashCode();
	}
}
