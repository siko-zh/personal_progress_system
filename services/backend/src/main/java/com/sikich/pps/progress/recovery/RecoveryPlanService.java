package com.sikich.pps.progress.recovery;

import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.progress.recovery.dto.RecoveryPlanItem;
import com.sikich.pps.progress.recovery.dto.RecoveryPlanResponse;
import com.sikich.pps.tracking.habit.HabitRepository;
import com.sikich.pps.tracking.habit.MeasurementType;

@Service
@Transactional(readOnly = true)
public class RecoveryPlanService {

	static final int MAX_ITEMS = 3;

	private final HabitRepository habitRepository;

	public RecoveryPlanService(HabitRepository habitRepository) {
		this.habitRepository = habitRepository;
	}

	public RecoveryPlanResponse plan(UUID userId) {
		List<RecoveryPlanItem> items = habitRepository
				.findAllByUserIdAndActiveOrderByCreatedAtDesc(userId, true)
				.stream()
				.filter(habit -> habit.getMeasurementType() == MeasurementType.TIME
						&& habit.getMinimumTarget() != null)
				.limit(MAX_ITEMS)
				.map(habit -> new RecoveryPlanItem(
						habit.getId(), habit.getTitle(), habit.getMinimumTarget()))
				.toList();

		return new RecoveryPlanResponse(
				items.stream().mapToInt(RecoveryPlanItem::minutes).sum(),
				items);
	}
}
