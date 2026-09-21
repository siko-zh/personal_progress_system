package com.sikich.pps.tracking.habit;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import com.sikich.pps.tracking.skipreason.SkipReason;

@Entity
@Table(name = "habit_entries")
public class HabitEntry {

	@Id
	private UUID id;

	@Column(name = "habit_id", nullable = false)
	private UUID habitId;

	@Column(name = "user_id", nullable = false)
	private UUID userId;

	@Column(name = "local_date", nullable = false)
	private LocalDate localDate;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false)
	private HabitEntryStatus status;

	@Column
	private Integer value;

	@Column
	private String note;

	@Enumerated(EnumType.STRING)
	@Column(name = "skip_reason")
	private SkipReason skipReason;

	@Column(name = "created_at", nullable = false)
	private Instant createdAt;

	protected HabitEntry() {
	}

	public HabitEntry(UUID id, UUID habitId, UUID userId, LocalDate localDate,
			HabitEntryStatus status, Integer value, String note, SkipReason skipReason) {
		this.id = id;
		this.habitId = habitId;
		this.userId = userId;
		this.localDate = localDate;
		this.status = status;
		this.value = value;
		this.note = note;
		this.skipReason = skipReason;
		this.createdAt = Instant.now();
	}

	public void replaceWith(HabitEntryStatus status, Integer value, String note, SkipReason skipReason) {
		this.status = status;
		this.value = value;
		this.note = note;
		this.skipReason = skipReason;
	}

	public UUID getId() {
		return id;
	}

	public UUID getHabitId() {
		return habitId;
	}

	public UUID getUserId() {
		return userId;
	}

	public LocalDate getLocalDate() {
		return localDate;
	}

	public HabitEntryStatus getStatus() {
		return status;
	}

	public Integer getValue() {
		return value;
	}

	public String getNote() {
		return note;
	}

	public SkipReason getSkipReason() {
		return skipReason;
	}

	public Instant getCreatedAt() {
		return createdAt;
	}

	@Override
	public boolean equals(Object other) {
		if (this == other) {
			return true;
		}
		if (!(other instanceof HabitEntry entry)) {
			return false;
		}
		return id != null && id.equals(entry.id);
	}

	@Override
	public int hashCode() {
		return id == null ? 0 : id.hashCode();
	}
}
