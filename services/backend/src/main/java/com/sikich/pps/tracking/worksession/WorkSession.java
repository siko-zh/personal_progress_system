package com.sikich.pps.tracking.worksession;

import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "work_sessions")
public class WorkSession {

	@Id
	private UUID id;

	@Column(name = "user_id", nullable = false)
	private UUID userId;

	@Column(name = "task_id")
	private UUID taskId;

	@Column(name = "habit_id")
	private UUID habitId;

	@Column(name = "started_at", nullable = false)
	private Instant startedAt;

	@Column(name = "ended_at")
	private Instant endedAt;

	@Column(name = "duration_minutes")
	private Integer durationMinutes;

	@Enumerated(EnumType.STRING)
	@Column(name = "tracking_method", nullable = false)
	private TrackingMethod trackingMethod;

	@Column(name = "result_note")
	private String resultNote;

	@Enumerated(EnumType.STRING)
	@Column(name = "completion_status", nullable = false)
	private CompletionStatus status;

	@Column(name = "created_at", nullable = false)
	private Instant createdAt;

	protected WorkSession() {
	}

	public WorkSession(UUID id, UUID userId, UUID taskId, Instant startedAt, TrackingMethod trackingMethod) {
		this(id, userId, taskId, null, startedAt, trackingMethod);
	}

	public WorkSession(UUID id, UUID userId, UUID taskId, UUID habitId, Instant startedAt,
			TrackingMethod trackingMethod) {
		this.id = id;
		this.userId = userId;
		this.taskId = taskId;
		this.habitId = habitId;
		this.startedAt = startedAt;
		this.trackingMethod = trackingMethod != null ? trackingMethod : TrackingMethod.TIMER;
		this.status = CompletionStatus.RUNNING;
		this.createdAt = Instant.now();
	}

	public void complete(Instant endedAt, String resultNote) {
		requireRunning();
		if (endedAt.isBefore(startedAt)) {
			throw new IllegalArgumentException("Session cannot end before it starts");
		}
		long minutes = Duration.between(startedAt, endedAt).toMinutes();
		this.endedAt = endedAt;
		this.durationMinutes = (int) Math.max(1, minutes);
		this.resultNote = resultNote;
		this.status = CompletionStatus.COMPLETED;
	}

	public void completeManual(Instant startedAt, int durationMinutes, String resultNote) {
		requireRunning();
		if (durationMinutes <= 0) {
			throw new IllegalArgumentException("Session duration must be positive");
		}
		this.startedAt = startedAt;
		this.endedAt = startedAt.plus(durationMinutes, ChronoUnit.MINUTES);
		this.durationMinutes = durationMinutes;
		this.resultNote = resultNote;
		this.status = CompletionStatus.COMPLETED;
	}

	public void abandon() {
		requireRunning();
		this.status = CompletionStatus.ABANDONED;
	}

	private void requireRunning() {
		if (status != CompletionStatus.RUNNING) {
			throw new IllegalStateException("Only a running session can be finished");
		}
	}

	public UUID getId() {
		return id;
	}

	public UUID getUserId() {
		return userId;
	}

	public UUID getTaskId() {
		return taskId;
	}

	public UUID getHabitId() {
		return habitId;
	}

	public Instant getStartedAt() {
		return startedAt;
	}

	public Instant getEndedAt() {
		return endedAt;
	}

	public Integer getDurationMinutes() {
		return durationMinutes;
	}

	public TrackingMethod getTrackingMethod() {
		return trackingMethod;
	}

	public String getResultNote() {
		return resultNote;
	}

	public CompletionStatus getStatus() {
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
		if (!(other instanceof WorkSession session)) {
			return false;
		}
		return id != null && id.equals(session.id);
	}

	@Override
	public int hashCode() {
		return id == null ? 0 : id.hashCode();
	}
}
