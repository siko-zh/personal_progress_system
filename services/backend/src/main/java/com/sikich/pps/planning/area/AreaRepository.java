package com.sikich.pps.planning.area;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AreaRepository extends JpaRepository<Area, UUID> {

	List<Area> findAllByGoalIdOrderByCreatedAtAsc(UUID goalId);

	List<Area> findAllByGoalIdAndStatusOrderByCreatedAtAsc(UUID goalId, AreaStatus status);

	Optional<Area> findByIdAndGoalId(UUID id, UUID goalId);

	@Query("select a from Area a join Goal g on a.goalId = g.id where a.id = :id and g.userId = :userId")
	Optional<Area> findByIdAndUserId(@Param("id") UUID id, @Param("userId") UUID userId);

	@Query("select a from Area a join Goal g on a.goalId = g.id where g.userId = :userId order by a.createdAt asc")
	List<Area> findAllByUserId(@Param("userId") UUID userId);
}
