package com.sikich.pps.planning.area;

import java.time.Instant;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

@Entity
@Table(name = "areas")
public class Area {

	@Id
	private UUID id;

	@Column(name = "goal_id", nullable = false)
	private UUID goalId;

	@Column(nullable = false)
	private String title;

	@Column
	private String description;

	@Column(nullable = false)
	private Integer weight;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false)
	private AreaStatus status;

	@Column(name = "created_at", nullable = false)
	private Instant createdAt;

	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	protected Area() {
	}

	public Area(UUID id, UUID goalId, String title, String description, Integer weight) {
		this(id, goalId, title, description, weight, AreaStatus.ACTIVE);
	}

	public Area(UUID id, UUID goalId, String title, String description, Integer weight, AreaStatus status) {
		Instant now = Instant.now();
		this.id = id;
		this.goalId = goalId;
		this.title = title;
		this.description = description;
		this.weight = weight != null ? weight : 1;
		this.status = status != null ? status : AreaStatus.ACTIVE;
		this.createdAt = now;
		this.updatedAt = now;
	}

	@PreUpdate
	void touchUpdatedAt() {
		this.updatedAt = Instant.now();
	}

	public UUID getId() {
		return id;
	}

	public UUID getGoalId() {
		return goalId;
	}

	public String getTitle() {
		return title;
	}

	public String getDescription() {
		return description;
	}

	public Integer getWeight() {
		return weight;
	}

	public AreaStatus getStatus() {
		return status;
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
		if (!(other instanceof Area area)) {
			return false;
		}
		return id != null && id.equals(area.id);
	}

	@Override
	public int hashCode() {
		return id == null ? 0 : id.hashCode();
	}
}
