package com.sikich.pps.tracking.habit;

import java.time.Instant;
import java.util.List;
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
@Table(name = "habit_revisions")
public class HabitRevision {

	@Id
	private UUID id;

	@Column(name = "habit_id", nullable = false)
	private UUID habitId;

	@Column(nullable = false)
	private int version;

	@Column(name = "changed_fields", nullable = false, columnDefinition = "text[]")
	private List<String> changedFields;

	@JdbcTypeCode(SqlTypes.JSON)
	@Column(name = "previous_values", nullable = false, columnDefinition = "jsonb")
	private Map<String, Object> previousValues;

	@JdbcTypeCode(SqlTypes.JSON)
	@Column(name = "new_values", nullable = false, columnDefinition = "jsonb")
	private Map<String, Object> newValues;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false)
	private RevisionSource source;

	@Column(name = "created_at", nullable = false)
	private Instant createdAt;

	protected HabitRevision() {
	}

	public HabitRevision(UUID id, UUID habitId, int version, List<String> changedFields,
			Map<String, Object> previousValues, Map<String, Object> newValues, RevisionSource source) {
		this.id = id;
		this.habitId = habitId;
		this.version = version;
		this.changedFields = List.copyOf(changedFields);
		this.previousValues = Map.copyOf(previousValues);
		this.newValues = Map.copyOf(newValues);
		this.source = source;
		this.createdAt = Instant.now();
	}

	public UUID getId() {
		return id;
	}

	public UUID getHabitId() {
		return habitId;
	}

	public int getVersion() {
		return version;
	}

	public List<String> getChangedFields() {
		return changedFields;
	}

	public Map<String, Object> getPreviousValues() {
		return previousValues;
	}

	public Map<String, Object> getNewValues() {
		return newValues;
	}

	public RevisionSource getSource() {
		return source;
	}

	public Instant getCreatedAt() {
		return createdAt;
	}

	@Override
	public boolean equals(Object other) {
		if (this == other) {
			return true;
		}
		if (!(other instanceof HabitRevision revision)) {
			return false;
		}
		return id != null && id.equals(revision.id);
	}

	@Override
	public int hashCode() {
		return id == null ? 0 : id.hashCode();
	}
}
