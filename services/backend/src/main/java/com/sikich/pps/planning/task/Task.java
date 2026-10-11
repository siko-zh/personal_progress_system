package com.sikich.pps.planning.task;

import java.time.Instant;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

import com.sikich.pps.tracking.skipreason.SkipReason;

@Entity
@Table(name = "tasks")
public class Task {

	@Id
	private UUID id;

	@Column(name = "user_id", nullable = false)
	private UUID userId;

	@Column(name = "area_id")
	private UUID areaId;

	@Column(name = "habit_id")
	private UUID habitId;

	@Column(nullable = false)
	private String title;

	@Column
	private String description;

	@Enumerated(EnumType.STRING)
	@Column(name = "task_type", nullable = false)
	private TaskType taskType;

	@Column(name = "estimated_minutes")
	private Integer estimatedMinutes;

	@Column(name = "minimum_minutes")
	private Integer minimumMinutes;

	@Column(name = "scheduled_start")
	private Instant scheduledStart;

	@Column(name = "scheduled_end")
	private Instant scheduledEnd;

	@Enumerated(EnumType.STRING)
	@Column(name = "schedule_source")
	private ScheduleSource scheduleSource;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false)
	private TaskStatus status;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false)
	private TaskPriority priority;

	@Enumerated(EnumType.STRING)
	@Column(name = "skip_reason")
	private SkipReason skipReason;

	@Column(name = "created_at", nullable = false)
	private Instant createdAt;

	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	@Column(name = "completed_at")
	private Instant completedAt;

	protected Task() {
	}

	public Task(UUID id, UUID userId, UUID areaId, String title, String description, TaskType taskType,
			Integer estimatedMinutes, Integer minimumMinutes, Instant scheduledStart, Instant scheduledEnd,
			TaskPriority priority) {
		this(id, userId, areaId, null, title, description, taskType, estimatedMinutes, minimumMinutes,
				scheduledStart, scheduledEnd, priority, null);
	}

	public Task(UUID id, UUID userId, UUID areaId, UUID habitId, String title, String description,
			TaskType taskType, Integer estimatedMinutes, Integer minimumMinutes, Instant scheduledStart,
			Instant scheduledEnd, TaskPriority priority, ScheduleSource scheduleSource) {
		validateMinutes(estimatedMinutes, minimumMinutes);
		validateSchedule(scheduledStart, scheduledEnd);

		Instant now = Instant.now();
		this.id = id;
		this.userId = userId;
		this.areaId = areaId;
		this.habitId = habitId;
		this.title = title;
		this.description = description;
		this.taskType = taskType != null ? taskType : TaskType.DEEP_WORK;
		this.estimatedMinutes = estimatedMinutes;
		this.minimumMinutes = minimumMinutes;
		this.scheduledStart = scheduledStart;
		this.scheduledEnd = scheduledEnd;
		this.scheduleSource = scheduledStart == null ? null : scheduleSource;
		this.status = TaskStatus.TODO;
		this.priority = priority != null ? priority : TaskPriority.MEDIUM;
		this.createdAt = now;
		this.updatedAt = now;
	}

	private static void validateMinutes(Integer estimatedMinutes, Integer minimumMinutes) {
		if (estimatedMinutes != null && estimatedMinutes <= 0) {
			throw new IllegalArgumentException("Estimated minutes must be positive");
		}
		if (minimumMinutes != null) {
			if (minimumMinutes <= 0) {
				throw new IllegalArgumentException("Minimum minutes must be positive");
			}
			if (estimatedMinutes != null && minimumMinutes > estimatedMinutes) {
				throw new IllegalArgumentException("Minimum minutes cannot exceed estimated normal target");
			}
		}
	}

	private static void validateSchedule(Instant scheduledStart, Instant scheduledEnd) {
		if (scheduledStart != null && scheduledEnd != null && scheduledEnd.isBefore(scheduledStart)) {
			throw new IllegalArgumentException("Scheduled end cannot be before scheduled start");
		}
	}

	@PreUpdate
	void touchUpdatedAt() {
		this.updatedAt = Instant.now();
	}

	public void update(String title, String description, TaskType taskType, Integer estimatedMinutes,
			Integer minimumMinutes, Instant scheduledStart, Instant scheduledEnd, TaskPriority priority,
			TaskStatus status, SkipReason skipReason, UUID areaId) {
		Integer effectiveEstimated = estimatedMinutes != null ? estimatedMinutes : this.estimatedMinutes;
		Integer effectiveMinimum = minimumMinutes != null ? minimumMinutes : this.minimumMinutes;
		validateMinutes(effectiveEstimated, effectiveMinimum);

		Instant effectiveStart = scheduledStart != null ? scheduledStart : this.scheduledStart;
		Instant effectiveEnd = scheduledEnd != null ? scheduledEnd : this.scheduledEnd;
		validateSchedule(effectiveStart, effectiveEnd);

		if (title != null && !title.isBlank()) {
			this.title = title;
		}
		if (description != null) {
			this.description = description;
		}
		if (taskType != null) {
			this.taskType = taskType;
		}
		if (estimatedMinutes != null) {
			this.estimatedMinutes = estimatedMinutes;
		}
		if (minimumMinutes != null) {
			this.minimumMinutes = minimumMinutes;
		}
		if (scheduledStart != null) {
			this.scheduledStart = scheduledStart;
		}
		if (scheduledEnd != null) {
			this.scheduledEnd = scheduledEnd;
		}
		if (priority != null) {
			this.priority = priority;
		}
		if (areaId != null) {
			this.areaId = areaId;
		}
		if (status != null) {
			applyStatus(status);
			if (status == TaskStatus.SKIPPED) {
				this.skipReason = skipReason;
			}
			else {
				this.skipReason = null;
			}
		}
		else if (skipReason != null && this.status == TaskStatus.SKIPPED) {
			this.skipReason = skipReason;
		}
	}

	public void archive() {
		this.status = TaskStatus.ARCHIVED;
	}

	public void schedule(Instant start, Instant end, ScheduleSource source) {
		validateSchedule(start, end);
		if (start == null || end == null || !end.isAfter(start)) {
			throw new IllegalArgumentException("Scheduled end must be after scheduled start");
		}
		this.scheduledStart = start;
		this.scheduledEnd = end;
		this.scheduleSource = source != null ? source : ScheduleSource.MANUAL;
	}

	public void unschedule() {
		this.scheduledStart = null;
		this.scheduledEnd = null;
		this.scheduleSource = null;
	}

	private void applyStatus(TaskStatus status) {
		if (status == TaskStatus.COMPLETED && this.status != TaskStatus.COMPLETED) {
			complete();
		}
		else if (this.status == TaskStatus.COMPLETED && status != TaskStatus.COMPLETED) {
			this.completedAt = null;
			this.status = status;
		}
		else {
			this.status = status;
		}
	}

	public void markInProgress() {
		this.status = TaskStatus.IN_PROGRESS;
	}

	public void complete() {
		this.status = TaskStatus.COMPLETED;
		this.completedAt = Instant.now();
	}

	public void skip(SkipReason reason) {
		this.status = TaskStatus.SKIPPED;
		this.skipReason = reason;
	}

	public void cancel() {
		this.status = TaskStatus.CANCELLED;
	}

	public UUID getId() {
		return id;
	}

	public UUID getUserId() {
		return userId;
	}

	public UUID getAreaId() {
		return areaId;
	}

	public UUID getHabitId() {
		return habitId;
	}

	public String getTitle() {
		return title;
	}

	public String getDescription() {
		return description;
	}

	public TaskType getTaskType() {
		return taskType;
	}

	public Integer getEstimatedMinutes() {
		return estimatedMinutes;
	}

	public Integer getMinimumMinutes() {
		return minimumMinutes;
	}

	public Instant getScheduledStart() {
		return scheduledStart;
	}

	public Instant getScheduledEnd() {
		return scheduledEnd;
	}

	public ScheduleSource getScheduleSource() {
		return scheduleSource;
	}

	public TaskStatus getStatus() {
		return status;
	}

	public TaskPriority getPriority() {
		return priority;
	}

	public SkipReason getSkipReason() {
		return skipReason;
	}

	public Instant getCreatedAt() {
		return createdAt;
	}

	public Instant getUpdatedAt() {
		return updatedAt;
	}

	public Instant getCompletedAt() {
		return completedAt;
	}

	@Override
	public boolean equals(Object other) {
		if (this == other) {
			return true;
		}
		if (!(other instanceof Task task)) {
			return false;
		}
		return id != null && id.equals(task.id);
	}

	@Override
	public int hashCode() {
		return id == null ? 0 : id.hashCode();
	}
}
