package com.sikich.pps.tracking.habit;

import java.time.Instant;
import java.util.UUID;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

@Entity
@Table(name = "habits")
public class Habit {

	@Id
	private UUID id;

	@Column(name = "user_id", nullable = false)
	private UUID userId;

	@Column(name = "goal_id")
	private UUID goalId;

	@Column(name = "area_id")
	private UUID areaId;

	@Column(nullable = false)
	private String title;

	@Column
	private String description;

	@Enumerated(EnumType.STRING)
	@Column(name = "measurement_type", nullable = false)
	private MeasurementType measurementType;

	@Enumerated(EnumType.STRING)
	@Column(name = "frequency_type", nullable = false)
	private FrequencyType frequencyType;

	@JdbcTypeCode(SqlTypes.JSON)
	@Column(name = "frequency_config", nullable = false, columnDefinition = "jsonb")
	private String frequencyConfig;

	@Column(name = "normal_target")
	private Integer normalTarget;

	@Column(name = "minimum_target")
	private Integer minimumTarget;

	@Enumerated(EnumType.STRING)
	@Column(name = "target_unit")
	private TargetUnit targetUnit;

	@JdbcTypeCode(SqlTypes.JSON)
	@Column(name = "preferred_time_windows", nullable = false, columnDefinition = "jsonb")
	private String preferredTimeWindows;

	@JdbcTypeCode(SqlTypes.JSON)
	@Column(name = "avoid_time_windows", nullable = false, columnDefinition = "jsonb")
	private String avoidTimeWindows;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false)
	private HabitPriority priority;

	@Column(nullable = false)
	private boolean active;

	@Column(name = "created_at", nullable = false)
	private Instant createdAt;

	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	protected Habit() {
	}

	public Habit(UUID id, UUID userId, UUID areaId, String title, String description,
			MeasurementType measurementType, FrequencyType frequencyType, String frequencyConfig,
			Integer normalTarget, Integer minimumTarget, TargetUnit targetUnit,
			String preferredTimeWindows, String avoidTimeWindows, HabitPriority priority) {
		this(id, userId, null, areaId, title, description, measurementType, frequencyType,
				frequencyConfig, normalTarget, minimumTarget, targetUnit, preferredTimeWindows,
				avoidTimeWindows, priority);
	}

	public Habit(UUID id, UUID userId, UUID goalId, UUID areaId, String title, String description,
			MeasurementType measurementType, FrequencyType frequencyType, String frequencyConfig,
			Integer normalTarget, Integer minimumTarget, TargetUnit targetUnit,
			String preferredTimeWindows, String avoidTimeWindows, HabitPriority priority) {
		validateTargets(normalTarget, minimumTarget);
		Instant now = Instant.now();
		this.id = id;
		this.userId = userId;
		this.goalId = goalId;
		this.areaId = areaId;
		this.title = title;
		this.description = description;
		this.measurementType = measurementType != null ? measurementType : MeasurementType.TIME;
		this.frequencyType = frequencyType != null ? frequencyType : FrequencyType.DAILY;
		this.frequencyConfig = frequencyConfig != null ? frequencyConfig : "{}";
		this.normalTarget = normalTarget;
		this.minimumTarget = minimumTarget;
		this.targetUnit = targetUnit;
		this.preferredTimeWindows = preferredTimeWindows != null ? preferredTimeWindows : "[]";
		this.avoidTimeWindows = avoidTimeWindows != null ? avoidTimeWindows : "[]";
		this.priority = priority != null ? priority : HabitPriority.MEDIUM;
		this.active = true;
		this.createdAt = now;
		this.updatedAt = now;
	}

	public void update(String title, String description, UUID areaId,
			MeasurementType measurementType, FrequencyType frequencyType, String frequencyConfig,
			Integer normalTarget, Integer minimumTarget, TargetUnit targetUnit,
			String preferredTimeWindows, String avoidTimeWindows,
			HabitPriority priority, Boolean active) {
		update(title, description, null, areaId, measurementType, frequencyType, frequencyConfig,
				normalTarget, minimumTarget, targetUnit, preferredTimeWindows, avoidTimeWindows,
				priority, active);
	}

	public void update(String title, String description, UUID goalId, UUID areaId,
			MeasurementType measurementType, FrequencyType frequencyType, String frequencyConfig,
			Integer normalTarget, Integer minimumTarget, TargetUnit targetUnit,
			String preferredTimeWindows, String avoidTimeWindows,
			HabitPriority priority, Boolean active) {
		Integer effectiveNormal = normalTarget != null ? normalTarget : this.normalTarget;
		Integer effectiveMinimum = minimumTarget != null ? minimumTarget : this.minimumTarget;
		validateTargets(effectiveNormal, effectiveMinimum);

		if (title != null && !title.isBlank()) {
			this.title = title;
		}
		if (description != null) {
			this.description = description;
		}
		if (goalId != null) {
			this.goalId = goalId;
		}
		if (areaId != null) {
			this.areaId = areaId;
		}
		if (measurementType != null) {
			this.measurementType = measurementType;
		}
		if (frequencyType != null) {
			this.frequencyType = frequencyType;
		}
		if (frequencyConfig != null) {
			this.frequencyConfig = frequencyConfig;
		}
		if (normalTarget != null) {
			this.normalTarget = normalTarget;
		}
		if (minimumTarget != null) {
			this.minimumTarget = minimumTarget;
		}
		if (targetUnit != null) {
			this.targetUnit = targetUnit;
		}
		if (preferredTimeWindows != null) {
			this.preferredTimeWindows = preferredTimeWindows;
		}
		if (avoidTimeWindows != null) {
			this.avoidTimeWindows = avoidTimeWindows;
		}
		if (priority != null) {
			this.priority = priority;
		}
		if (active != null) {
			this.active = active;
		}
	}

	private static void validateTargets(Integer normalTarget, Integer minimumTarget) {
		if (normalTarget != null && minimumTarget != null && minimumTarget > normalTarget) {
			throw new IllegalArgumentException("Minimum target cannot exceed normal target");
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

	public UUID getGoalId() {
		return goalId;
	}

	public UUID getAreaId() {
		return areaId;
	}

	public String getTitle() {
		return title;
	}

	public String getDescription() {
		return description;
	}

	public MeasurementType getMeasurementType() {
		return measurementType;
	}

	public FrequencyType getFrequencyType() {
		return frequencyType;
	}

	public String getFrequencyConfig() {
		return frequencyConfig;
	}

	public Integer getNormalTarget() {
		return normalTarget;
	}

	public Integer getMinimumTarget() {
		return minimumTarget;
	}

	public TargetUnit getTargetUnit() {
		return targetUnit;
	}

	public String getPreferredTimeWindows() {
		return preferredTimeWindows;
	}

	public String getAvoidTimeWindows() {
		return avoidTimeWindows;
	}

	public HabitPriority getPriority() {
		return priority;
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
		if (!(other instanceof Habit habit)) {
			return false;
		}
		return id != null && id.equals(habit.id);
	}

	@Override
	public int hashCode() {
		return id == null ? 0 : id.hashCode();
	}
}
