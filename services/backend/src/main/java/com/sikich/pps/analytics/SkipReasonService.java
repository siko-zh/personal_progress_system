package com.sikich.pps.analytics;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.analytics.dto.SkipReasonStat;
import com.sikich.pps.identity.user.User;
import com.sikich.pps.identity.user.UserRepository;
import com.sikich.pps.planning.task.Task;
import com.sikich.pps.planning.task.TaskRepository;
import com.sikich.pps.shared.error.UserNotFoundException;
import com.sikich.pps.tracking.habit.HabitEntry;
import com.sikich.pps.tracking.habit.HabitEntryRepository;
import com.sikich.pps.tracking.skipreason.SkipReason;

@Service
@Transactional(readOnly = true)
public class SkipReasonService {

	static final int PERIOD_DAYS = 90;

	private final UserRepository userRepository;
	private final TaskRepository taskRepository;
	private final HabitEntryRepository habitEntryRepository;

	public SkipReasonService(UserRepository userRepository, TaskRepository taskRepository,
			HabitEntryRepository habitEntryRepository) {
		this.userRepository = userRepository;
		this.taskRepository = taskRepository;
		this.habitEntryRepository = habitEntryRepository;
	}

	public List<SkipReasonStat> skipReasons(UUID userId) {
		User user = userRepository.findById(userId)
				.orElseThrow(() -> new UserNotFoundException(userId));
		ZoneId zone = ZoneId.of(user.getTimezone());
		LocalDate today = LocalDate.now(zone);
		LocalDate from = today.minusDays(PERIOD_DAYS - 1);
		Instant fromInstant = from.atStartOfDay(zone).toInstant();
		Instant toInstant = today.plusDays(1).atStartOfDay(zone).toInstant();

		Map<SkipReason, Integer> counts = new HashMap<>();
		for (Task task : taskRepository.findAllByUserIdOrderByCreatedAtDesc(userId)) {
			if (task.getSkipReason() == null || task.getUpdatedAt() == null) {
				continue;
			}
			if (task.getUpdatedAt().isBefore(fromInstant) || !task.getUpdatedAt().isBefore(toInstant)) {
				continue;
			}
			counts.merge(task.getSkipReason(), 1, Integer::sum);
		}
		for (HabitEntry entry : habitEntryRepository
				.findAllByUserIdAndLocalDateBetweenOrderByLocalDateAsc(userId, from, today)) {
			if (entry.getSkipReason() == null) {
				continue;
			}
			counts.merge(entry.getSkipReason(), 1, Integer::sum);
		}

		List<SkipReasonStat> stats = new ArrayList<>();
		for (Map.Entry<SkipReason, Integer> entry : counts.entrySet()) {
			stats.add(new SkipReasonStat(
					entry.getKey().name(), entry.getKey().getLabel(), entry.getValue()));
		}
		stats.sort(Comparator.comparingInt(SkipReasonStat::count).reversed());
		return stats;
	}
}
