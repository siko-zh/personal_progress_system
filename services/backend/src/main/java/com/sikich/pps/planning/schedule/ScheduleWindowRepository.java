package com.sikich.pps.planning.schedule;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface ScheduleWindowRepository extends JpaRepository<ScheduleWindow, UUID> {

	List<ScheduleWindow> findAllByUserIdOrderByDayOfWeekAscStartTimeAsc(UUID userId);

	List<ScheduleWindow> findAllByUserIdAndDayOfWeekOrderByStartTimeAsc(UUID userId, int dayOfWeek);

	Optional<ScheduleWindow> findByIdAndUserId(UUID id, UUID userId);
}
