package com.sikich.pps.planning.ai;

import java.time.Instant;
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
@Table(name = "plan_proposals")
public class PlanProposal {

	@Id
	private UUID id;

	@Column(name = "user_id", nullable = false)
	private UUID userId;

	@Column(name = "habit_id", nullable = false)
	private UUID habitId;

	@Column(name = "source_input")
	private String sourceInput;

	@JdbcTypeCode(SqlTypes.JSON)
	@Column(name = "habit_snapshot", nullable = false, columnDefinition = "jsonb")
	private String habitSnapshot;

	@JdbcTypeCode(SqlTypes.JSON)
	@Column(name = "candidate_slots", nullable = false, columnDefinition = "jsonb")
	private String candidateSlots;

	@Column(nullable = false)
	private String explanation;

	@JdbcTypeCode(SqlTypes.JSON)
	@Column(nullable = false, columnDefinition = "jsonb")
	private String warnings;

	@Column(name = "expires_at", nullable = false)
	private Instant expiresAt;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false)
	private ProposalStatus status;

	@Column(name = "created_at", nullable = false)
	private Instant createdAt;

	protected PlanProposal() {
	}

	public PlanProposal(UUID id, UUID userId, UUID habitId, String sourceInput, String habitSnapshot,
			String candidateSlots, String explanation, String warnings, Instant expiresAt) {
		this.id = id;
		this.userId = userId;
		this.habitId = habitId;
		this.sourceInput = sourceInput;
		this.habitSnapshot = habitSnapshot;
		this.candidateSlots = candidateSlots;
		this.explanation = explanation;
		this.warnings = warnings;
		this.expiresAt = expiresAt;
		this.status = ProposalStatus.PENDING;
		this.createdAt = Instant.now();
	}

	public boolean isExpired(Instant now) {
		return !expiresAt.isAfter(now);
	}

	public void accept() {
		this.status = ProposalStatus.ACCEPTED;
	}

	public void reject() {
		this.status = ProposalStatus.REJECTED;
	}

	public void expire() {
		this.status = ProposalStatus.EXPIRED;
	}

	public UUID getId() {
		return id;
	}

	public UUID getUserId() {
		return userId;
	}

	public UUID getHabitId() {
		return habitId;
	}

	public String getSourceInput() {
		return sourceInput;
	}

	public String getHabitSnapshot() {
		return habitSnapshot;
	}

	public String getCandidateSlots() {
		return candidateSlots;
	}

	public String getExplanation() {
		return explanation;
	}

	public String getWarnings() {
		return warnings;
	}

	public Instant getExpiresAt() {
		return expiresAt;
	}

	public ProposalStatus getStatus() {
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
		if (!(other instanceof PlanProposal proposal)) {
			return false;
		}
		return id != null && id.equals(proposal.id);
	}

	@Override
	public int hashCode() {
		return id == null ? 0 : id.hashCode();
	}
}
