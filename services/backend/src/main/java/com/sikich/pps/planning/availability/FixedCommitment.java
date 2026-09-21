package com.sikich.pps.planning.availability;

import java.time.Instant;
import java.time.LocalDate;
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
@Table(name = "fixed_commitments")
public class FixedCommitment {

	@Id
	private UUID id;

	@Column(name = "user_id", nullable = false)
	private UUID userId;

	@Column(nullable = false)
	private String title;

	@Column(name = "commitment_date")
	private LocalDate date;

	@Column(name = "day_of_week")
	private Integer dayOfWeek;

	@Column(name = "start_time", nullable = false)
	private LocalTime startTime;

	@Column(name = "end_time", nullable = false)
	private LocalTime endTime;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false)
	private AvailabilitySource source;

	@Column(name = "created_at", nullable = false)
	private Instant createdAt;

	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	protected FixedCommitment() {
	}

	public FixedCommitment(UUID id, UUID userId, String title, LocalDate date, Integer dayOfWeek,
			LocalTime startTime, LocalTime endTime, AvailabilitySource source) {
		validateDateOrDay(date, dayOfWeek);
		validateTime(startTime, endTime);
		Instant now = Instant.now();
		this.id = id;
		this.userId = userId;
		this.title = title;
		this.date = date;
		this.dayOfWeek = dayOfWeek;
		this.startTime = startTime;
		this.endTime = endTime;
		this.source = source != null ? source : AvailabilitySource.MANUAL;
		this.createdAt = now;
		this.updatedAt = now;
	}

	public void update(String title, LocalDate date, Integer dayOfWeek,
			LocalTime startTime, LocalTime endTime) {
		LocalDate effectiveDate;
		Integer effectiveDay;
		if (date != null || dayOfWeek != null) {
			effectiveDate = date;
			effectiveDay = dayOfWeek;
		}
		else {
			effectiveDate = this.date;
			effectiveDay = this.dayOfWeek;
		}
		LocalTime effectiveStart = startTime != null ? startTime : this.startTime;
		LocalTime effectiveEnd = endTime != null ? endTime : this.endTime;
		validateDateOrDay(effectiveDate, effectiveDay);
		validateTime(effectiveStart, effectiveEnd);

		if (title != null && !title.isBlank()) {
			this.title = title;
		}
		this.date = effectiveDate;
		this.dayOfWeek = effectiveDay;
		if (startTime != null) {
			this.startTime = startTime;
		}
		if (endTime != null) {
			this.endTime = endTime;
		}
	}

	public boolean isRecurring() {
		return dayOfWeek != null;
	}

	private static void validateDateOrDay(LocalDate date, Integer dayOfWeek) {
		if ((date == null) == (dayOfWeek == null)) {
			throw new IllegalArgumentException("Exactly one of date or dayOfWeek must be set");
		}
		if (dayOfWeek != null && (dayOfWeek < 1 || dayOfWeek > 7)) {
			throw new IllegalArgumentException("Day of week must be between 1 (Monday) and 7 (Sunday)");
		}
	}

	private static void validateTime(LocalTime startTime, LocalTime endTime) {
		if (!endTime.isAfter(startTime)) {
			throw new IllegalArgumentException("Commitment end must be after commitment start");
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

	public String getTitle() {
		return title;
	}

	public LocalDate getDate() {
		return date;
	}

	public Integer getDayOfWeek() {
		return dayOfWeek;
	}

	public LocalTime getStartTime() {
		return startTime;
	}

	public LocalTime getEndTime() {
		return endTime;
	}

	public AvailabilitySource getSource() {
		return source;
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
		if (!(other instanceof FixedCommitment commitment)) {
			return false;
		}
		return id != null && id.equals(commitment.id);
	}

	@Override
	public int hashCode() {
		return id == null ? 0 : id.hashCode();
	}
}
