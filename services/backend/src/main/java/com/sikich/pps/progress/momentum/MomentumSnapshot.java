package com.sikich.pps.progress.momentum;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "momentum_snapshots")
public class MomentumSnapshot {

	@Id
	private UUID id;

	@Column(name = "user_id", nullable = false)
	private UUID userId;

	@Column(name = "local_date", nullable = false)
	private LocalDate localDate;

	@Column(nullable = false)
	private int score;

	@Column(name = "work_minutes", nullable = false)
	private int workMinutes;

	@Column(name = "completed_tasks", nullable = false)
	private int completedTasks;

	@Column(name = "completed_habits", nullable = false)
	private int completedHabits;

	@Column(name = "goal_coverage", nullable = false)
	private int goalCoverage;

	@Column(name = "active_goals", nullable = false)
	private int activeGoals;

	@Column(name = "minimum_day_maintained", nullable = false)
	private boolean minimumDayMaintained;

	@Column(name = "trend_7d", nullable = false)
	private double trend7d;

	@Column(name = "trend_14d", nullable = false)
	private double trend14d;

	@Column(name = "trend_30d", nullable = false)
	private double trend30d;

	@Column(name = "momentum_algorithm_version", nullable = false)
	private String algorithmVersion;

	@Column(name = "created_at", nullable = false)
	private Instant createdAt;

	protected MomentumSnapshot() {
	}

	public MomentumSnapshot(UUID id, UUID userId, LocalDate localDate, int score, int workMinutes,
			int completedTasks, int completedHabits, int goalCoverage, int activeGoals,
			boolean minimumDayMaintained, double trend7d, double trend14d, double trend30d,
			String algorithmVersion) {
		this.id = id;
		this.userId = userId;
		this.localDate = localDate;
		this.score = score;
		this.workMinutes = workMinutes;
		this.completedTasks = completedTasks;
		this.completedHabits = completedHabits;
		this.goalCoverage = goalCoverage;
		this.activeGoals = activeGoals;
		this.minimumDayMaintained = minimumDayMaintained;
		this.trend7d = trend7d;
		this.trend14d = trend14d;
		this.trend30d = trend30d;
		this.algorithmVersion = algorithmVersion;
		this.createdAt = Instant.now();
	}

	public UUID getId() {
		return id;
	}

	public UUID getUserId() {
		return userId;
	}

	public LocalDate getLocalDate() {
		return localDate;
	}

	public int getScore() {
		return score;
	}

	public int getWorkMinutes() {
		return workMinutes;
	}

	public int getCompletedTasks() {
		return completedTasks;
	}

	public int getCompletedHabits() {
		return completedHabits;
	}

	public int getGoalCoverage() {
		return goalCoverage;
	}

	public int getActiveGoals() {
		return activeGoals;
	}

	public boolean isMinimumDayMaintained() {
		return minimumDayMaintained;
	}

	public double getTrend7d() {
		return trend7d;
	}

	public double getTrend14d() {
		return trend14d;
	}

	public double getTrend30d() {
		return trend30d;
	}

	public String getAlgorithmVersion() {
		return algorithmVersion;
	}

	public Instant getCreatedAt() {
		return createdAt;
	}

	@Override
	public boolean equals(Object other) {
		if (this == other) {
			return true;
		}
		if (!(other instanceof MomentumSnapshot snapshot)) {
			return false;
		}
		return id != null && id.equals(snapshot.id);
	}

	@Override
	public int hashCode() {
		return id == null ? 0 : id.hashCode();
	}
}
