package com.sikich.pps.planning.goal;

import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.planning.goal.dto.CreateGoalRequest;
import com.sikich.pps.planning.goal.dto.GoalResponse;
import com.sikich.pps.planning.goal.dto.UpdateGoalRequest;

@Service
@Transactional
public class GoalService {

	private final GoalRepository goalRepository;

	public GoalService(GoalRepository goalRepository) {
		this.goalRepository = goalRepository;
	}

	@Transactional(readOnly = true)
	public List<GoalResponse> listGoals(UUID userId, GoalStatus status) {
		List<Goal> goals = (status != null)
				? goalRepository.findAllByUserIdAndStatusOrderByCreatedAtDesc(userId, status)
				: goalRepository.findAllByUserIdOrderByCreatedAtDesc(userId);
		return goals.stream().map(GoalResponse::from).toList();
	}

	public GoalResponse createGoal(UUID userId, CreateGoalRequest request) {
		if (request.startDate() != null && request.targetDate() != null
				&& request.targetDate().isBefore(request.startDate())) {
			throw new InvalidGoalDatesException("Target date cannot be before start date");
		}

		Goal goal = new Goal(
				UUID.randomUUID(),
				userId,
				request.title().trim(),
				request.description(),
				request.priority() != null ? request.priority() : GoalPriority.MEDIUM,
				request.startDate(),
				request.targetDate());

		Goal saved = goalRepository.save(goal);
		return GoalResponse.from(saved);
	}

	@Transactional(readOnly = true)
	public GoalResponse getGoal(UUID userId, UUID id) {
		Goal goal = goalRepository.findByIdAndUserId(id, userId)
				.orElseThrow(() -> new GoalNotFoundException(id));
		return GoalResponse.from(goal);
	}

	public GoalResponse updateGoal(UUID userId, UUID id, UpdateGoalRequest request) {
		Goal goal = goalRepository.findByIdAndUserId(id, userId)
				.orElseThrow(() -> new GoalNotFoundException(id));

		try {
			goal.update(
					request.title() != null ? request.title().trim() : null,
					request.description(),
					request.priority(),
					request.status(),
					request.startDate(),
					request.targetDate());
		} catch (IllegalArgumentException ex) {
			throw new InvalidGoalDatesException(ex.getMessage());
		}

		Goal saved = goalRepository.save(goal);
		return GoalResponse.from(saved);
	}

	public void deleteGoal(UUID userId, UUID id, boolean hard) {
		Goal goal = goalRepository.findByIdAndUserId(id, userId)
				.orElseThrow(() -> new GoalNotFoundException(id));

		if (hard) {
			goalRepository.delete(goal);
		} else {
			goal.archive();
			goalRepository.save(goal);
		}
	}
}
