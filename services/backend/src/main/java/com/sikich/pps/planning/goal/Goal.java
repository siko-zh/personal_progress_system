package com.sikich.pps.planning.goal;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

@Entity
@Table(name = "goals")
public class Goal {

	@Id
	private UUID id;

	@Column(name = "user_id", nullable = false)
	private UUID userId;

	@Column(nullable = false)
	private String title;

	@Column
	private String description;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false)
	private GoalStatus status;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false)
	private GoalPriority priority;

	@Column(name = "start_date")
	private LocalDate startDate;

	@Column(name = "target_date")
	private LocalDate targetDate;

	@Column(name = "created_at", nullable = false)
	private Instant createdAt;

	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	protected Goal() {
	}

	public Goal(UUID id, UUID userId, String title, String description, GoalPriority priority, LocalDate startDate,
			LocalDate targetDate) {
		validateDates(startDate, targetDate);
		Instant now = Instant.now();
		this.id = id;
		this.userId = userId;
		this.title = title;
		this.description = description;
		this.status = GoalStatus.ACTIVE;
		this.priority = priority != null ? priority : GoalPriority.MEDIUM;
		this.startDate = startDate;
		this.targetDate = targetDate;
		this.createdAt = now;
		this.updatedAt = now;
	}

	public void update(String title, String description, GoalPriority priority, GoalStatus status,
			LocalDate startDate, LocalDate targetDate) {
		LocalDate effectiveStart = startDate != null ? startDate : this.startDate;
		LocalDate effectiveTarget = targetDate != null ? targetDate : this.targetDate;
		validateDates(effectiveStart, effectiveTarget);

		if (title != null && !title.isBlank()) {
			this.title = title;
		}
		if (description != null) {
			this.description = description;
		}
		if (priority != null) {
			this.priority = priority;
		}
		if (status != null) {
			this.status = status;
		}
		if (startDate != null) {
			this.startDate = startDate;
		}
		if (targetDate != null) {
			this.targetDate = targetDate;
		}
	}

	public void archive() {
		this.status = GoalStatus.ARCHIVED;
	}

	private static void validateDates(LocalDate startDate, LocalDate targetDate) {
		if (startDate != null && targetDate != null && targetDate.isBefore(startDate)) {
			throw new IllegalArgumentException("Target date cannot be before start date");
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

	public String getDescription() {
		return description;
	}

	public GoalStatus getStatus() {
		return status;
	}

	public GoalPriority getPriority() {
		return priority;
	}

	public LocalDate getStartDate() {
		return startDate;
	}

	public LocalDate getTargetDate() {
		return targetDate;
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
		if (!(other instanceof Goal goal)) {
			return false;
		}
		return id != null && id.equals(goal.id);
	}

	@Override
	public int hashCode() {
		return id == null ? 0 : id.hashCode();
	}
}
