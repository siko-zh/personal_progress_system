package com.sikich.pps.planning.availability;

import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.planning.availability.dto.AvailabilityRuleResponse;
import com.sikich.pps.planning.availability.dto.CreateAvailabilityRuleRequest;
import com.sikich.pps.planning.availability.dto.CreateFixedCommitmentRequest;
import com.sikich.pps.planning.availability.dto.FixedCommitmentResponse;
import com.sikich.pps.planning.availability.dto.UpdateAvailabilityRuleRequest;
import com.sikich.pps.planning.availability.dto.UpdateFixedCommitmentRequest;

@Service
@Transactional
public class AvailabilityService {

	private final AvailabilityRuleRepository ruleRepository;
	private final FixedCommitmentRepository commitmentRepository;

	public AvailabilityService(AvailabilityRuleRepository ruleRepository,
			FixedCommitmentRepository commitmentRepository) {
		this.ruleRepository = ruleRepository;
		this.commitmentRepository = commitmentRepository;
	}

	@Transactional(readOnly = true)
	public List<AvailabilityRuleResponse> listRules(UUID userId, Integer dayOfWeek, Boolean active) {
		List<AvailabilityRule> rules;
		if (dayOfWeek != null) {
			rules = ruleRepository.findAllByUserIdAndDayOfWeekOrderByStartTimeAsc(userId, dayOfWeek);
		}
		else if (active != null) {
			rules = ruleRepository.findAllByUserIdAndActiveOrderByDayOfWeekAscStartTimeAsc(userId, active);
		}
		else {
			rules = ruleRepository.findAllByUserIdOrderByDayOfWeekAscStartTimeAsc(userId);
		}
		return rules.stream().map(AvailabilityRuleResponse::from).toList();
	}

	public AvailabilityRuleResponse createRule(UUID userId, CreateAvailabilityRuleRequest request) {
		try {
			AvailabilityRule rule = new AvailabilityRule(
					UUID.randomUUID(),
					userId,
					request.dayOfWeek(),
					request.startTime(),
					request.endTime(),
					request.kind(),
					request.source());

			return AvailabilityRuleResponse.from(ruleRepository.save(rule));
		}
		catch (IllegalArgumentException exception) {
			throw new InvalidAvailabilityException(exception.getMessage());
		}
	}

	@Transactional(readOnly = true)
	public AvailabilityRuleResponse getRule(UUID userId, UUID id) {
		return AvailabilityRuleResponse.from(ruleRepository.findByIdAndUserId(id, userId)
				.orElseThrow(() -> new AvailabilityNotFoundException(id)));
	}

	public AvailabilityRuleResponse updateRule(UUID userId, UUID id, UpdateAvailabilityRuleRequest request) {
		AvailabilityRule rule = ruleRepository.findByIdAndUserId(id, userId)
				.orElseThrow(() -> new AvailabilityNotFoundException(id));

		try {
			rule.update(
					request.dayOfWeek(),
					request.startTime(),
					request.endTime(),
					request.kind(),
					request.active());
		}
		catch (IllegalArgumentException exception) {
			throw new InvalidAvailabilityException(exception.getMessage());
		}

		return AvailabilityRuleResponse.from(ruleRepository.save(rule));
	}

	public void deleteRule(UUID userId, UUID id) {
		AvailabilityRule rule = ruleRepository.findByIdAndUserId(id, userId)
				.orElseThrow(() -> new AvailabilityNotFoundException(id));
		ruleRepository.delete(rule);
	}

	@Transactional(readOnly = true)
	public List<FixedCommitmentResponse> listCommitments(UUID userId) {
		return commitmentRepository.findAllByUserIdOrderByDayOfWeekAscStartTimeAsc(userId)
				.stream()
				.map(FixedCommitmentResponse::from)
				.toList();
	}

	public FixedCommitmentResponse createCommitment(UUID userId, CreateFixedCommitmentRequest request) {
		try {
			FixedCommitment commitment = new FixedCommitment(
					UUID.randomUUID(),
					userId,
					request.title().trim(),
					request.date(),
					request.dayOfWeek(),
					request.startTime(),
					request.endTime(),
					request.source());

			return FixedCommitmentResponse.from(commitmentRepository.save(commitment));
		}
		catch (IllegalArgumentException exception) {
			throw new InvalidAvailabilityException(exception.getMessage());
		}
	}

	@Transactional(readOnly = true)
	public FixedCommitmentResponse getCommitment(UUID userId, UUID id) {
		return FixedCommitmentResponse.from(commitmentRepository.findByIdAndUserId(id, userId)
				.orElseThrow(() -> new AvailabilityNotFoundException(id)));
	}

	public FixedCommitmentResponse updateCommitment(
			UUID userId, UUID id, UpdateFixedCommitmentRequest request) {
		FixedCommitment commitment = commitmentRepository.findByIdAndUserId(id, userId)
				.orElseThrow(() -> new AvailabilityNotFoundException(id));

		try {
			commitment.update(
					request.title() != null ? request.title().trim() : null,
					request.date(),
					request.dayOfWeek(),
					request.startTime(),
					request.endTime());
		}
		catch (IllegalArgumentException exception) {
			throw new InvalidAvailabilityException(exception.getMessage());
		}

		return FixedCommitmentResponse.from(commitmentRepository.save(commitment));
	}

	public void deleteCommitment(UUID userId, UUID id) {
		FixedCommitment commitment = commitmentRepository.findByIdAndUserId(id, userId)
				.orElseThrow(() -> new AvailabilityNotFoundException(id));
		commitmentRepository.delete(commitment);
	}
}
