package com.sikich.pps.planning.schedule;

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
@Table(name = "schedule_windows")
public class ScheduleWindow {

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
	@Column(name = "window_type", nullable = false)
	private WindowType windowType;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false)
	private SchedulePriority priority;

	@Column(name = "created_at", nullable = false)
	private Instant createdAt;

	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	protected ScheduleWindow() {
	}

	public ScheduleWindow(UUID id, UUID userId, int dayOfWeek, LocalTime startTime, LocalTime endTime,
			WindowType windowType, SchedulePriority priority) {
		validateDay(dayOfWeek);
		validateTime(startTime, endTime);
		Instant now = Instant.now();
		this.id = id;
		this.userId = userId;
		this.dayOfWeek = dayOfWeek;
		this.startTime = startTime;
		this.endTime = endTime;
		this.windowType = windowType != null ? windowType : WindowType.FLEXIBLE;
		this.priority = priority != null ? priority : SchedulePriority.MEDIUM;
		this.createdAt = now;
		this.updatedAt = now;
	}

	public void update(Integer dayOfWeek, LocalTime startTime, LocalTime endTime,
			WindowType windowType, SchedulePriority priority) {
		int effectiveDay = dayOfWeek != null ? dayOfWeek : this.dayOfWeek;
		LocalTime effectiveStart = startTime != null ? startTime : this.startTime;
		LocalTime effectiveEnd = endTime != null ? endTime : this.endTime;
		validateDay(effectiveDay);
		validateTime(effectiveStart, effectiveEnd);

		this.dayOfWeek = effectiveDay;
		this.startTime = effectiveStart;
		this.endTime = effectiveEnd;
		if (windowType != null) {
			this.windowType = windowType;
		}
		if (priority != null) {
			this.priority = priority;
		}
	}

	public boolean overlaps(int otherDay, LocalTime otherStart, LocalTime otherEnd) {
		return this.dayOfWeek == otherDay
				&& this.startTime.isBefore(otherEnd)
				&& otherStart.isBefore(this.endTime);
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

	public WindowType getWindowType() {
		return windowType;
	}

	public SchedulePriority getPriority() {
		return priority;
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
		if (!(other instanceof ScheduleWindow window)) {
			return false;
		}
		return id != null && id.equals(window.id);
	}

	@Override
	public int hashCode() {
		return id == null ? 0 : id.hashCode();
	}
}
