package com.sikich.pps.planning.area;

import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.planning.area.dto.AreaResponse;
import com.sikich.pps.planning.goal.GoalRepository;

@Service
@Transactional(readOnly = true)
public class AreaService {

	private final AreaRepository areaRepository;
	private final GoalRepository goalRepository;

	public AreaService(AreaRepository areaRepository, GoalRepository goalRepository) {
		this.areaRepository = areaRepository;
		this.goalRepository = goalRepository;
	}

	public List<AreaResponse> listAreas(UUID userId, UUID goalId) {
		List<Area> areas;
		if (goalId != null) {
			goalRepository.findByIdAndUserId(goalId, userId)
					.orElseThrow(() -> new AreaNotFoundException(goalId));
			areas = areaRepository.findAllByGoalIdOrderByCreatedAtAsc(goalId);
		}
		else {
			areas = areaRepository.findAllByUserId(userId);
		}
		return areas.stream().map(AreaResponse::from).toList();
	}

	public AreaResponse getArea(UUID userId, UUID id) {
		return areaRepository.findByIdAndUserId(id, userId)
				.map(AreaResponse::from)
				.orElseThrow(() -> new AreaNotFoundException(id));
	}
}
