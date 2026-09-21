package com.sikich.pps.planning.availability;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface AvailabilityRuleRepository extends JpaRepository<AvailabilityRule, UUID> {

	List<AvailabilityRule> findAllByUserIdOrderByDayOfWeekAscStartTimeAsc(UUID userId);

	List<AvailabilityRule> findAllByUserIdAndDayOfWeekOrderByStartTimeAsc(UUID userId, int dayOfWeek);

	List<AvailabilityRule> findAllByUserIdAndActiveOrderByDayOfWeekAscStartTimeAsc(UUID userId, boolean active);

	Optional<AvailabilityRule> findByIdAndUserId(UUID id, UUID userId);
}
