package com.sikich.pps.planning.ai;

import java.time.Instant;
import java.util.LinkedHashMap;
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
@Table(name = "change_proposals")
public class ChangeProposal {

	@Id
	private UUID id;

	@Column(name = "user_id", nullable = false)
	private UUID userId;

	@Column(name = "target_entity", nullable = false)
	private String targetEntity;

	@Column(name = "entity_id", nullable = false)
	private UUID entityId;

	@JdbcTypeCode(SqlTypes.JSON)
	@Column(name = "requested_changes", nullable = false, columnDefinition = "jsonb")
	private Map<String, Object> requestedChanges;

	@JdbcTypeCode(SqlTypes.JSON)
	@Column(name = "validation_result", nullable = false, columnDefinition = "jsonb")
	private Map<String, Object> validationResult;

	@JdbcTypeCode(SqlTypes.JSON)
	@Column(name = "before_snapshot", nullable = false, columnDefinition = "jsonb")
	private Map<String, Object> beforeSnapshot;

	@JdbcTypeCode(SqlTypes.JSON)
	@Column(name = "after_snapshot", nullable = false, columnDefinition = "jsonb")
	private Map<String, Object> afterSnapshot;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false)
	private ChangeProposalStatus status;

	@Column(name = "created_at", nullable = false)
	private Instant createdAt;

	protected ChangeProposal() {
	}

	public ChangeProposal(UUID id, UUID userId, String targetEntity, UUID entityId,
			Map<String, Object> requestedChanges, Map<String, Object> validationResult,
			Map<String, Object> beforeSnapshot, Map<String, Object> afterSnapshot) {
		this.id = id;
		this.userId = userId;
		this.targetEntity = targetEntity;
		this.entityId = entityId;
		this.requestedChanges = new LinkedHashMap<>(requestedChanges);
		this.validationResult = new LinkedHashMap<>(validationResult);
		this.beforeSnapshot = new LinkedHashMap<>(beforeSnapshot);
		this.afterSnapshot = new LinkedHashMap<>(afterSnapshot);
		this.status = ChangeProposalStatus.PENDING;
		this.createdAt = Instant.now();
	}

	@SuppressWarnings("unchecked")
	public boolean isValid() {
		Object valid = validationResult.get("valid");
		return Boolean.TRUE.equals(valid);
	}

	public void confirm() {
		this.status = ChangeProposalStatus.CONFIRMED;
	}

	public void reject() {
		this.status = ChangeProposalStatus.REJECTED;
	}

	public UUID getId() {
		return id;
	}

	public UUID getUserId() {
		return userId;
	}

	public String getTargetEntity() {
		return targetEntity;
	}

	public UUID getEntityId() {
		return entityId;
	}

	public Map<String, Object> getRequestedChanges() {
		return requestedChanges;
	}

	public Map<String, Object> getValidationResult() {
		return validationResult;
	}

	public Map<String, Object> getBeforeSnapshot() {
		return beforeSnapshot;
	}

	public Map<String, Object> getAfterSnapshot() {
		return afterSnapshot;
	}

	public ChangeProposalStatus getStatus() {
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
		if (!(other instanceof ChangeProposal proposal)) {
			return false;
		}
		return id != null && id.equals(proposal.id);
	}

	@Override
	public int hashCode() {
		return id == null ? 0 : id.hashCode();
	}
}
