package com.sikich.pps.planning.goal;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.LocalDate;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.identity.user.User;
import com.sikich.pps.identity.user.UserRepository;
import com.sikich.pps.support.AbstractIntegrationTest;

@Transactional
class GoalRepositoryTest extends AbstractIntegrationTest {

	@Autowired
	private GoalRepository goalRepository;

	@Autowired
	private UserRepository userRepository;

	@Test
	void savesGoalWithDefaults() {
		UUID userId = createUser();

		Goal saved = goalRepository.saveAndFlush(new Goal(
				UUID.randomUUID(),
				userId,
				"Get Junior Java Backend position",
				"Long-term career goal",
				GoalPriority.HIGH,
				LocalDate.of(2026, 1, 1),
				LocalDate.of(2027, 1, 1)));

		Goal found = goalRepository.findById(saved.getId()).orElseThrow();

		assertEquals("Get Junior Java Backend position", found.getTitle());
		assertEquals(GoalStatus.ACTIVE, found.getStatus());
		assertEquals(GoalPriority.HIGH, found.getPriority());
		assertEquals(userId, found.getUserId());
	}

	@Test
	void findsOnlyGoalsOfGivenUser() {
		UUID userId = createUser();
		UUID otherUserId = createUser();

		Goal saved = goalRepository.saveAndFlush(new Goal(
				UUID.randomUUID(), userId, "My goal", null, GoalPriority.MEDIUM, null, null));
		goalRepository.saveAndFlush(new Goal(
				UUID.randomUUID(), otherUserId, "Other goal", null, GoalPriority.LOW, null, null));

		assertTrue(goalRepository.findByIdAndUserId(saved.getId(), userId).isPresent());
		assertTrue(goalRepository.findByIdAndUserId(saved.getId(), otherUserId).isEmpty());
		assertEquals(1, goalRepository.findAllByUserIdOrderByCreatedAtDesc(userId).size());
	}

	private UUID createUser() {
		return userRepository.save(new User(
				UUID.randomUUID(),
				"goal-" + UUID.randomUUID() + "@example.com",
				"hash",
				"Europe/Prague",
				"ru")).getId();
	}
}
