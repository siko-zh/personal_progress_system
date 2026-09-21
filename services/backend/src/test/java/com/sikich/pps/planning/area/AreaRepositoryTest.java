package com.sikich.pps.planning.area;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.identity.user.User;
import com.sikich.pps.identity.user.UserRepository;
import com.sikich.pps.planning.goal.Goal;
import com.sikich.pps.planning.goal.GoalPriority;
import com.sikich.pps.planning.goal.GoalRepository;
import com.sikich.pps.support.AbstractIntegrationTest;

@Transactional
class AreaRepositoryTest extends AbstractIntegrationTest {

	@Autowired
	private AreaRepository areaRepository;

	@Autowired
	private GoalRepository goalRepository;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private jakarta.persistence.EntityManager entityManager;

	@Test
	void savesAreaWithDefaults() {
		UUID userId = createUser();
		Goal goal = createGoal(userId, "Become Senior Backend Developer");

		Area area = areaRepository.saveAndFlush(new Area(
				UUID.randomUUID(),
				goal.getId(),
				"Spring Boot",
				"Deep dive into Spring ecosystems",
				2));

		Area found = areaRepository.findById(area.getId()).orElseThrow();

		assertEquals("Spring Boot", found.getTitle());
		assertEquals("Deep dive into Spring ecosystems", found.getDescription());
		assertEquals(2, found.getWeight());
		assertEquals(AreaStatus.ACTIVE, found.getStatus());
		assertEquals(goal.getId(), found.getGoalId());
	}

	@Test
	void filtersByGoalAndStatus() {
		UUID userId = createUser();
		Goal goal1 = createGoal(userId, "Goal 1");
		Goal goal2 = createGoal(userId, "Goal 2");

		Area area1 = areaRepository.saveAndFlush(new Area(
				UUID.randomUUID(), goal1.getId(), "Algorithms", null, 1, AreaStatus.ACTIVE));
		Area area2 = areaRepository.saveAndFlush(new Area(
				UUID.randomUUID(), goal1.getId(), "Old topic", null, 1, AreaStatus.ARCHIVED));
		areaRepository.saveAndFlush(new Area(
				UUID.randomUUID(), goal2.getId(), "Other Area", null, 1, AreaStatus.ACTIVE));

		List<Area> allGoal1 = areaRepository.findAllByGoalIdOrderByCreatedAtAsc(goal1.getId());
		assertEquals(2, allGoal1.size());

		List<Area> activeGoal1 = areaRepository.findAllByGoalIdAndStatusOrderByCreatedAtAsc(goal1.getId(), AreaStatus.ACTIVE);
		assertEquals(1, activeGoal1.size());
		assertEquals("Algorithms", activeGoal1.getFirst().getTitle());

		assertTrue(areaRepository.findByIdAndGoalId(area1.getId(), goal1.getId()).isPresent());
		assertTrue(areaRepository.findByIdAndGoalId(area1.getId(), goal2.getId()).isEmpty());
	}

	@Test
	void findsOnlyAreasForCorrectUser() {
		UUID user1 = createUser();
		UUID user2 = createUser();
		Goal goal1 = createGoal(user1, "User 1 Goal");
		Goal goal2 = createGoal(user2, "User 2 Goal");

		Area area1 = areaRepository.saveAndFlush(new Area(
				UUID.randomUUID(), goal1.getId(), "Kafka", null, 1));
		areaRepository.saveAndFlush(new Area(
				UUID.randomUUID(), goal2.getId(), "English", null, 1));

		assertTrue(areaRepository.findByIdAndUserId(area1.getId(), user1).isPresent());
		assertTrue(areaRepository.findByIdAndUserId(area1.getId(), user2).isEmpty());

		List<Area> user1Areas = areaRepository.findAllByUserId(user1);
		assertEquals(1, user1Areas.size());
		assertEquals("Kafka", user1Areas.getFirst().getTitle());
	}

	@Test
	void cascadesDeletionWhenGoalDeleted() {
		UUID userId = createUser();
		Goal goal = createGoal(userId, "Temporary Goal");

		Area area = areaRepository.saveAndFlush(new Area(
				UUID.randomUUID(), goal.getId(), "Area under temp goal", null, 1));

		goalRepository.delete(goal);
		goalRepository.flush();
		entityManager.clear();

		assertTrue(areaRepository.findById(area.getId()).isEmpty());
	}

	private UUID createUser() {
		return userRepository.save(new User(
				UUID.randomUUID(),
				"area-" + UUID.randomUUID() + "@example.com",
				"hash",
				"Europe/Prague",
				"ru")).getId();
	}

	private Goal createGoal(UUID userId, String title) {
		return goalRepository.saveAndFlush(new Goal(
				UUID.randomUUID(),
				userId,
				title,
				null,
				GoalPriority.MEDIUM,
				LocalDate.of(2026, 1, 1),
				LocalDate.of(2026, 12, 31)));
	}
}
