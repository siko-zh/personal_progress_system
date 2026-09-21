package com.sikich.pps.planning.schedule;

import java.time.LocalTime;
import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.planning.schedule.dto.CreateScheduleWindowRequest;
import com.sikich.pps.planning.schedule.dto.ScheduleWindowResponse;
import com.sikich.pps.planning.schedule.dto.UpdateScheduleWindowRequest;

@Service
@Transactional
public class ScheduleWindowService {

	private final ScheduleWindowRepository scheduleWindowRepository;

	public ScheduleWindowService(ScheduleWindowRepository scheduleWindowRepository) {
		this.scheduleWindowRepository = scheduleWindowRepository;
	}

	@Transactional(readOnly = true)
	public List<ScheduleWindowResponse> listWindows(UUID userId, Integer dayOfWeek) {
		List<ScheduleWindow> windows = dayOfWeek != null
				? scheduleWindowRepository.findAllByUserIdAndDayOfWeekOrderByStartTimeAsc(userId, dayOfWeek)
				: scheduleWindowRepository.findAllByUserIdOrderByDayOfWeekAscStartTimeAsc(userId);
		return windows.stream().map(ScheduleWindowResponse::from).toList();
	}

	public ScheduleWindowResponse createWindow(UUID userId, CreateScheduleWindowRequest request) {
		try {
			ScheduleWindow window = new ScheduleWindow(
					UUID.randomUUID(),
					userId,
					request.dayOfWeek(),
					request.startTime(),
					request.endTime(),
					request.windowType(),
					request.priority());
			requireNoOverlap(userId, null, window.getDayOfWeek(), window.getStartTime(), window.getEndTime());

			return ScheduleWindowResponse.from(scheduleWindowRepository.save(window));
		}
		catch (IllegalArgumentException exception) {
			throw new InvalidScheduleWindowException(exception.getMessage());
		}
	}

	@Transactional(readOnly = true)
	public ScheduleWindowResponse getWindow(UUID userId, UUID id) {
		return ScheduleWindowResponse.from(scheduleWindowRepository.findByIdAndUserId(id, userId)
				.orElseThrow(() -> new ScheduleWindowNotFoundException(id)));
	}

	public ScheduleWindowResponse updateWindow(UUID userId, UUID id, UpdateScheduleWindowRequest request) {
		ScheduleWindow window = scheduleWindowRepository.findByIdAndUserId(id, userId)
				.orElseThrow(() -> new ScheduleWindowNotFoundException(id));

		try {
			int effectiveDay = request.dayOfWeek() != null ? request.dayOfWeek() : window.getDayOfWeek();
			LocalTime effectiveStart = request.startTime() != null ? request.startTime() : window.getStartTime();
			LocalTime effectiveEnd = request.endTime() != null ? request.endTime() : window.getEndTime();
			requireNoOverlap(userId, id, effectiveDay, effectiveStart, effectiveEnd);

			window.update(
					request.dayOfWeek(),
					request.startTime(),
					request.endTime(),
					request.windowType(),
					request.priority());
		}
		catch (IllegalArgumentException exception) {
			throw new InvalidScheduleWindowException(exception.getMessage());
		}

		return ScheduleWindowResponse.from(scheduleWindowRepository.save(window));
	}

	public void deleteWindow(UUID userId, UUID id) {
		ScheduleWindow window = scheduleWindowRepository.findByIdAndUserId(id, userId)
				.orElseThrow(() -> new ScheduleWindowNotFoundException(id));
		scheduleWindowRepository.delete(window);
	}

	private void requireNoOverlap(UUID userId, UUID excludeId, int dayOfWeek,
			LocalTime startTime, LocalTime endTime) {
		boolean overlaps = scheduleWindowRepository
				.findAllByUserIdAndDayOfWeekOrderByStartTimeAsc(userId, dayOfWeek)
				.stream()
				.filter(existing -> excludeId == null || !existing.getId().equals(excludeId))
				.anyMatch(existing -> existing.overlaps(dayOfWeek, startTime, endTime));
		if (overlaps) {
			throw new InvalidScheduleWindowException("Window overlaps an existing window on the same day");
		}
	}
}
