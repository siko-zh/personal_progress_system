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

	@Column(length = 255)
	private String title;

	@Column(name = "started_at", nullable = false)
	private Instant startedAt;

	@Column(name = "ended_at")
	private Instant endedAt;

	@Column(name = "duration_minutes")
	private Integer durationMinutes;

	@Enumerated(EnumType.STRING)
	@Column(name = "focus_mode", nullable = false)
	private FocusSessionMode focusMode;

	@Column(name = "planned_minutes")
	private Integer plannedMinutes;

	@Column(name = "focus_minutes", nullable = false)
	private int focusMinutes;

	@Column(name = "short_break_minutes", nullable = false)
	private int shortBreakMinutes;

	@Column(name = "long_break_minutes", nullable = false)
	private int longBreakMinutes;

	@Column(name = "cycles_before_long_break", nullable = false)
	private int cyclesBeforeLongBreak;

	@Enumerated(EnumType.STRING)
	@Column(name = "current_phase", nullable = false)
	private FocusSessionPhase currentPhase;

	@Column(name = "phase_started_at", nullable = false)
	private Instant phaseStartedAt;

	@Column(name = "phase_elapsed_seconds", nullable = false)
	private int phaseElapsedSeconds;

	@Column(name = "focused_seconds", nullable = false)
	private int focusedSeconds;

	@Column(name = "completed_focus_cycles", nullable = false)
	private int completedFocusCycles;

	@Column(name = "paused_at")
	private Instant pausedAt;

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
		this(id, userId, taskId, habitId, null, startedAt, trackingMethod, FocusSessionMode.SIMPLE,
				null, 25, 5, 15, 4);
	}

	public WorkSession(UUID id, UUID userId, UUID taskId, UUID habitId, String title,
			Instant startedAt, TrackingMethod trackingMethod, FocusSessionMode focusMode,
			Integer plannedMinutes, int focusMinutes, int shortBreakMinutes,
			int longBreakMinutes, int cyclesBeforeLongBreak) {
		validateConfiguration(plannedMinutes, focusMinutes, shortBreakMinutes, longBreakMinutes,
				cyclesBeforeLongBreak);
		this.id = id;
		this.userId = userId;
		this.taskId = taskId;
		this.habitId = habitId;
		this.title = title;
		this.startedAt = startedAt;
		this.trackingMethod = trackingMethod != null ? trackingMethod : TrackingMethod.TIMER;
		this.focusMode = focusMode != null ? focusMode : FocusSessionMode.SIMPLE;
		this.plannedMinutes = plannedMinutes;
		this.focusMinutes = focusMinutes;
		this.shortBreakMinutes = shortBreakMinutes;
		this.longBreakMinutes = longBreakMinutes;
		this.cyclesBeforeLongBreak = cyclesBeforeLongBreak;
		this.currentPhase = FocusSessionPhase.FOCUS;
		this.phaseStartedAt = startedAt;
		this.status = CompletionStatus.RUNNING;
		this.createdAt = Instant.now();
	}

	private static void validateConfiguration(Integer plannedMinutes, int focusMinutes,
			int shortBreakMinutes, int longBreakMinutes, int cyclesBeforeLongBreak) {
		if (plannedMinutes != null && (plannedMinutes < 1 || plannedMinutes > 1440)) {
			throw new IllegalArgumentException("Planned minutes must be between 1 and 1440");
		}
		if (focusMinutes < 1 || focusMinutes > 180) {
			throw new IllegalArgumentException("Focus minutes must be between 1 and 180");
		}
		if (shortBreakMinutes < 1 || shortBreakMinutes > 60) {
			throw new IllegalArgumentException("Short break minutes must be between 1 and 60");
		}
		if (longBreakMinutes < 1 || longBreakMinutes > 180) {
			throw new IllegalArgumentException("Long break minutes must be between 1 and 180");
		}
		if (cyclesBeforeLongBreak < 1 || cyclesBeforeLongBreak > 12) {
			throw new IllegalArgumentException("Cycles before long break must be between 1 and 12");
		}
	}

	public void complete(Instant endedAt, String resultNote) {
		requireRunning();
		if (endedAt.isBefore(startedAt)) {
			throw new IllegalArgumentException("Session cannot end before it starts");
		}
		if (pausedAt == null) {
			captureRunningSegment(endedAt);
		}
		this.endedAt = endedAt;
		this.durationMinutes = Math.max(1, focusedSeconds / 60);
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
		this.focusedSeconds = durationMinutes * 60;
		this.phaseElapsedSeconds = durationMinutes * 60;
		this.resultNote = resultNote;
		this.status = CompletionStatus.COMPLETED;
	}

	public void pause(Instant at) {
		requireRunning();
		if (pausedAt != null) {
			throw new IllegalStateException("Session is already paused");
		}
		captureRunningSegment(at);
		this.pausedAt = at;
	}

	public void resume(Instant at) {
		requireRunning();
		if (pausedAt == null) {
			throw new IllegalStateException("Session is not paused");
		}
		this.pausedAt = null;
		this.phaseStartedAt = at;
	}

	public void advancePhase(Instant at) {
		requireRunning();
		if (focusMode != FocusSessionMode.POMODORO) {
			throw new IllegalStateException("Only Pomodoro sessions have work and break phases");
		}
		if (pausedAt != null) {
			throw new IllegalStateException("Resume the session before changing phase");
		}
		captureRunningSegment(at);
		if (currentPhase == FocusSessionPhase.FOCUS) {
			completedFocusCycles += 1;
			currentPhase = completedFocusCycles % cyclesBeforeLongBreak == 0
					? FocusSessionPhase.LONG_BREAK
					: FocusSessionPhase.SHORT_BREAK;
		}
		else {
			currentPhase = FocusSessionPhase.FOCUS;
		}
		phaseElapsedSeconds = 0;
		phaseStartedAt = at;
	}

	private void captureRunningSegment(Instant at) {
		if (at.isBefore(phaseStartedAt)) {
			throw new IllegalArgumentException("Session state time cannot move backwards");
		}
		long rawSeconds = Duration.between(phaseStartedAt, at).getSeconds();
		int seconds = (int) Math.min(Integer.MAX_VALUE, Math.max(0, rawSeconds));
		phaseElapsedSeconds = Math.addExact(phaseElapsedSeconds, seconds);
		if (currentPhase == FocusSessionPhase.FOCUS) {
			focusedSeconds = Math.addExact(focusedSeconds, seconds);
		}
		phaseStartedAt = at;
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

	public String getTitle() {
		return title;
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

	public FocusSessionMode getFocusMode() {
		return focusMode;
	}

	public Integer getPlannedMinutes() {
		return plannedMinutes;
	}

	public int getFocusMinutes() {
		return focusMinutes;
	}

	public int getShortBreakMinutes() {
		return shortBreakMinutes;
	}

	public int getLongBreakMinutes() {
		return longBreakMinutes;
	}

	public int getCyclesBeforeLongBreak() {
		return cyclesBeforeLongBreak;
	}

	public FocusSessionPhase getCurrentPhase() {
		return currentPhase;
	}

	public Instant getPhaseStartedAt() {
		return phaseStartedAt;
	}

	public int getPhaseElapsedSeconds() {
		return phaseElapsedSeconds;
	}

	public int getFocusedSeconds() {
		return focusedSeconds;
	}

	public int getCompletedFocusCycles() {
		return completedFocusCycles;
	}

	public Instant getPausedAt() {
		return pausedAt;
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
