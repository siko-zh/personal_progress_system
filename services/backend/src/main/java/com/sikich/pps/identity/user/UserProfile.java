package com.sikich.pps.identity.user;

import java.time.Instant;
import java.util.UUID;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

@Entity
@Table(name = "user_profiles")
public class UserProfile {

	@Id
	private UUID id;

	@Column(name = "user_id", nullable = false, unique = true)
	private UUID userId;

	@Column(name = "display_name")
	private String displayName;

	@Column(name = "planning_mode")
	private String planningMode;

	@Column(name = "preferred_feedback_style")
	private String preferredFeedbackStyle;

	@JdbcTypeCode(SqlTypes.JSON)
	@Column(name = "default_session_lengths", columnDefinition = "jsonb")
	private String defaultSessionLengths;

	@JdbcTypeCode(SqlTypes.JSON)
	@Column(name = "default_minimum_effort", columnDefinition = "jsonb")
	private String defaultMinimumEffort;

	@Column(name = "created_at", nullable = false)
	private Instant createdAt;

	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	protected UserProfile() {
	}

	public UserProfile(UUID id, UUID userId) {
		Instant now = Instant.now();
		this.id = id;
		this.userId = userId;
		this.createdAt = now;
		this.updatedAt = now;
	}

	public void update(String displayName, String planningMode, String preferredFeedbackStyle,
			String defaultSessionLengths, String defaultMinimumEffort) {
		if (displayName != null) {
			this.displayName = displayName.isBlank() ? null : displayName.trim();
		}
		if (planningMode != null) {
			this.planningMode = planningMode;
		}
		if (preferredFeedbackStyle != null) {
			this.preferredFeedbackStyle = preferredFeedbackStyle;
		}
		if (defaultSessionLengths != null) {
			this.defaultSessionLengths = defaultSessionLengths;
		}
		if (defaultMinimumEffort != null) {
			this.defaultMinimumEffort = defaultMinimumEffort;
		}
	}

	@PreUpdate
	void touchUpdatedAt() {
		this.updatedAt = Instant.now();
	}

	public UUID getId() {
		return id;
	}

	public UUID getUserId() {
		return userId;
	}

	public String getDisplayName() {
		return displayName;
	}

	public String getPlanningMode() {
		return planningMode;
	}

	public String getPreferredFeedbackStyle() {
		return preferredFeedbackStyle;
	}

	public String getDefaultSessionLengths() {
		return defaultSessionLengths;
	}

	public String getDefaultMinimumEffort() {
		return defaultMinimumEffort;
	}

	public Instant getCreatedAt() {
		return createdAt;
	}

	public Instant getUpdatedAt() {
		return updatedAt;
	}

	@Override
	public boolean equals(Object other) {
		if (this == other) {
			return true;
		}
		if (!(other instanceof UserProfile profile)) {
			return false;
		}
		return id != null && id.equals(profile.id);
	}

	@Override
	public int hashCode() {
		return id == null ? 0 : id.hashCode();
	}
}
