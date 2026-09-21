package com.sikich.pps.planning.availability;

import java.time.Instant;
import java.time.LocalTime;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

@Entity
@Table(name = "availability_rules")
public class AvailabilityRule {

	@Id
	private UUID id;

	@Column(name = "user_id", nullable = false)
	private UUID userId;

	@Column(name = "day_of_week", nullable = false)
	private int dayOfWeek;

	@Column(name = "start_time", nullable = false)
	private LocalTime startTime;

	@Column(name = "end_time", nullable = false)
	private LocalTime endTime;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false)
	private AvailabilityKind kind;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false)
	private AvailabilitySource source;

	@Column(nullable = false)
	private boolean active;

	@Column(name = "created_at", nullable = false)
	private Instant createdAt;

	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	protected AvailabilityRule() {
	}

	public AvailabilityRule(UUID id, UUID userId, int dayOfWeek, LocalTime startTime, LocalTime endTime,
			AvailabilityKind kind, AvailabilitySource source) {
		validateDay(dayOfWeek);
		validateTime(startTime, endTime);
		Instant now = Instant.now();
		this.id = id;
		this.userId = userId;
		this.dayOfWeek = dayOfWeek;
		this.startTime = startTime;
		this.endTime = endTime;
		this.kind = kind;
		this.source = source != null ? source : AvailabilitySource.MANUAL;
		this.active = this.source != AvailabilitySource.DERIVED_FROM_BEHAVIOR;
		this.createdAt = now;
		this.updatedAt = now;
	}

	public void update(Integer dayOfWeek, LocalTime startTime, LocalTime endTime,
			AvailabilityKind kind, Boolean active) {
		int effectiveDay = dayOfWeek != null ? dayOfWeek : this.dayOfWeek;
		LocalTime effectiveStart = startTime != null ? startTime : this.startTime;
		LocalTime effectiveEnd = endTime != null ? endTime : this.endTime;
		validateDay(effectiveDay);
		validateTime(effectiveStart, effectiveEnd);

		this.dayOfWeek = effectiveDay;
		this.startTime = effectiveStart;
		this.endTime = effectiveEnd;
		if (kind != null) {
			this.kind = kind;
		}
		if (active != null) {
			this.active = active;
		}
	}

	private static void validateDay(int dayOfWeek) {
		if (dayOfWeek < 1 || dayOfWeek > 7) {
			throw new IllegalArgumentException("Day of week must be between 1 (Monday) and 7 (Sunday)");
		}
	}

	private static void validateTime(LocalTime startTime, LocalTime endTime) {
		if (!endTime.isAfter(startTime)) {
			throw new IllegalArgumentException("Window end must be after window start");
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

	public int getDayOfWeek() {
		return dayOfWeek;
	}

	public LocalTime getStartTime() {
		return startTime;
	}

	public LocalTime getEndTime() {
		return endTime;
	}

	public AvailabilityKind getKind() {
		return kind;
	}

	public AvailabilitySource getSource() {
		return source;
	}

	public boolean isActive() {
		return active;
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
		if (!(other instanceof AvailabilityRule rule)) {
			return false;
		}
		return id != null && id.equals(rule.id);
	}

	@Override
	public int hashCode() {
		return id == null ? 0 : id.hashCode();
	}
}
