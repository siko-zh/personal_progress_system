package com.sikich.pps.tracking.habit;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.identity.user.User;
import com.sikich.pps.identity.user.UserRepository;
import com.sikich.pps.support.AbstractIntegrationTest;

@Transactional
class HabitRepositoryTest extends AbstractIntegrationTest {

	@Autowired
	private HabitRepository habitRepository;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private JdbcTemplate jdbcTemplate;

	@Test
	void savesHabitWithDefaults() {
		UUID userId = createUser();

		Habit saved = habitRepository.saveAndFlush(new Habit(
				UUID.randomUUID(), userId, null, "Study Java", "Daily deep work",
				MeasurementType.TIME, FrequencyType.DAILY, null,
				60, 20, TargetUnit.MINUTES, null, null, HabitPriority.HIGH));

		Habit found = habitRepository.findById(saved.getId()).orElseThrow();

		assertEquals("Study Java", found.getTitle());
		assertEquals(MeasurementType.TIME, found.getMeasurementType());
		assertEquals(FrequencyType.DAILY, found.getFrequencyType());
		assertEquals("{}", found.getFrequencyConfig());
		assertEquals(Integer.valueOf(60), found.getNormalTarget());
		assertEquals(Integer.valueOf(20), found.getMinimumTarget());
		assertEquals(TargetUnit.MINUTES, found.getTargetUnit());
		assertEquals(HabitPriority.HIGH, found.getPriority());
		assertTrue(found.isActive());
	}

	@Test
	void storesJsonbWindowsAndConfig() {
		UUID userId = createUser();

		Habit saved = habitRepository.saveAndFlush(new Habit(
				UUID.randomUUID(), userId, null, "Spring Boot", null,
				MeasurementType.TIME, FrequencyType.TIMES_PER_WEEK, "{\"times\":4}",
				60, null, TargetUnit.MINUTES,
				"[{\"day\":\"MON\",\"start\":\"14:00\",\"end\":\"15:00\"}]",
				"[{\"day\":\"TUE\",\"start\":\"19:00\",\"end\":\"22:00\"}]",
				null));

		Habit found = habitRepository.findById(saved.getId()).orElseThrow();

		assertEquals("{\"times\":4}", found.getFrequencyConfig());
		assertEquals("[{\"day\":\"MON\",\"start\":\"14:00\",\"end\":\"15:00\"}]", found.getPreferredTimeWindows());
		assertEquals("[{\"day\":\"TUE\",\"start\":\"19:00\",\"end\":\"22:00\"}]", found.getAvoidTimeWindows());
		assertEquals(HabitPriority.MEDIUM, found.getPriority());
	}

	@Test
	void findsOnlyActiveHabitsOfUser() {
		UUID userId = createUser();
		UUID otherUserId = createUser();

		Habit active = habitRepository.saveAndFlush(newHabit(userId));
		Habit inactive = habitRepository.saveAndFlush(newHabit(userId));
		inactive.update(null, null, null, null, null, null, null, null, null, null, null, null, false);
		habitRepository.saveAndFlush(inactive);
		habitRepository.saveAndFlush(newHabit(otherUserId));

		var all = habitRepository.findAllByUserIdOrderByCreatedAtDesc(userId);
		assertEquals(2, all.size());

		var actives = habitRepository.findAllByUserIdAndActiveOrderByCreatedAtDesc(userId, true);
		assertEquals(1, actives.size());
		assertEquals(active.getId(), actives.get(0).getId());

		assertTrue(habitRepository.findByIdAndUserId(active.getId(), userId).isPresent());
		assertTrue(habitRepository.findByIdAndUserId(active.getId(), otherUserId).isEmpty());
	}

	@Test
	void rejectsMinimumExceedingNormal() {
		UUID userId = createUser();

		assertThrows(IllegalArgumentException.class, () -> new Habit(
				UUID.randomUUID(), userId, null, "Bad", null,
				MeasurementType.COUNT, FrequencyType.DAILY, null,
				1, 2, TargetUnit.TASKS, null, null, null));

		assertThrows(DataIntegrityViolationException.class, () -> jdbcTemplate.update(
				"""
				insert into habits (id, user_id, title, measurement_type, frequency_type,
				    normal_target, minimum_target, created_at, updated_at)
				values (?, ?, 'Bad', 'COUNT', 'DAILY', 1, 2, now(), now())
				""",
				userId, UUID.randomUUID()));
	}

	private Habit newHabit(UUID userId) {
		return new Habit(
				UUID.randomUUID(), userId, null, "Habit " + UUID.randomUUID(), null,
				MeasurementType.TIME, FrequencyType.DAILY, null,
				30, 10, TargetUnit.MINUTES, null, null, null);
	}

	private UUID createUser() {
		return userRepository.save(new User(
				UUID.randomUUID(),
				"habit-" + UUID.randomUUID() + "@example.com",
				"hash",
				"Europe/Prague",
				"ru")).getId();
	}
}
