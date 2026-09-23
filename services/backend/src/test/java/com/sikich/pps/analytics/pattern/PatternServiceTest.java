package com.sikich.pps.analytics.pattern;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.analytics.pattern.dto.PatternResponse;
import com.sikich.pps.identity.user.User;
import com.sikich.pps.identity.user.UserRepository;
import com.sikich.pps.support.AbstractIntegrationTest;
import com.sikich.pps.tracking.worksession.TrackingMethod;
import com.sikich.pps.tracking.worksession.WorkSession;
import com.sikich.pps.tracking.worksession.WorkSessionRepository;

@Transactional
class PatternServiceTest extends AbstractIntegrationTest {

	private static final ZoneId ZONE = ZoneId.of("Europe/Prague");

	@Autowired
	private PatternService patternService;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private WorkSessionRepository workSessionRepository;

	private User user;

	@BeforeEach
	void setupData() {
		user = userRepository.save(new User(
				UUID.randomUUID(),
				"pattern-" + UUID.randomUUID() + "@example.com",
				"hash",
				"Europe/Prague",
				"ru"));
	}

	@Test
	void detectsWeekdayWorkPattern() {
		LocalDate monday = LocalDate.now(ZONE).with(DayOfWeek.MONDAY).minusWeeks(1);
		for (int i = 0; i < 12; i++) {
			completeSessionOn(monday, 14, 120);
		}
		for (int i = 0; i < 12; i++) {
			completeSessionOn(monday.plusDays(2), 10, 60);
		}

		List<PatternResponse> patterns = patternService.detectPatterns(user.getId());

		PatternResponse pattern = patterns.stream()
				.filter(candidate -> candidate.condition().equals("weekday_MONDAY"))
				.findFirst()
				.orElseThrow();
		assertEquals("work_minutes", pattern.metric());
		assertEquals("other_weekdays", pattern.comparison());
		assertEquals(12, pattern.observations());
		assertEquals(56, pattern.periodDays());
		assertEquals(100.0, pattern.differencePercent(), 0.001);
		assertEquals("observed association", pattern.interpretation());
	}

	@Test
	void suppressesSmallSamples() {
		LocalDate monday = LocalDate.now(ZONE).with(DayOfWeek.MONDAY).minusWeeks(1);
		for (int i = 0; i < 9; i++) {
			completeSessionOn(monday, 14, 120);
		}
		for (int i = 0; i < 12; i++) {
			completeSessionOn(monday.plusDays(2), 10, 60);
		}

		List<PatternResponse> patterns = patternService.detectPatterns(user.getId());

		assertTrue(patterns.stream().noneMatch(pattern -> pattern.condition().equals("weekday_MONDAY")));
	}

	@Test
	void suppressesWeakEffects() {
		LocalDate monday = LocalDate.now(ZONE).with(DayOfWeek.MONDAY).minusWeeks(1);
		for (int i = 0; i < 12; i++) {
			completeSessionOn(monday, 14, 65);
		}
		for (int i = 0; i < 12; i++) {
			completeSessionOn(monday.plusDays(2), 10, 60);
		}

		List<PatternResponse> patterns = patternService.detectPatterns(user.getId());

		assertTrue(patterns.stream().noneMatch(pattern -> pattern.condition().equals("weekday_MONDAY")));
	}

	@Test
	void detectsDaypartCompletionPattern() {
		LocalDate monday = LocalDate.now(ZONE).with(DayOfWeek.MONDAY).minusWeeks(1);
		for (int i = 0; i < 12; i++) {
			completeSessionOn(monday.plusDays(i % 5), 14, 60);
		}
		for (int i = 0; i < 6; i++) {
			completeSessionOn(monday.plusDays(i % 5), 9, 60);
		}
		for (int i = 0; i < 6; i++) {
			abandonSessionOn(monday.plusDays(i % 5), 9);
		}

		List<PatternResponse> patterns = patternService.detectPatterns(user.getId());

		PatternResponse afternoon = patterns.stream()
				.filter(pattern -> pattern.condition().equals("daypart_AFTERNOON"))
				.findFirst()
				.orElseThrow();
		assertEquals("completion_rate", afternoon.metric());
		assertEquals(12, afternoon.observations());
	}

	@Test
	void emptyHistoryProducesNothing() {
		assertEquals(0, patternService.detectPatterns(user.getId()).size());
	}

	private void completeSessionOn(LocalDate date, int hour, int minutes) {
		var start = date.atTime(hour, 0).atZone(ZONE).toInstant();
		WorkSession session = new WorkSession(
				UUID.randomUUID(), user.getId(), null, start, TrackingMethod.TIMER);
		session.complete(start.plus(minutes, ChronoUnit.MINUTES), null);
		workSessionRepository.saveAndFlush(session);
	}

	private void abandonSessionOn(LocalDate date, int hour) {
		var start = date.atTime(hour, 0).atZone(ZONE).toInstant();
		WorkSession session = new WorkSession(
				UUID.randomUUID(), user.getId(), null, start, TrackingMethod.TIMER);
		session.abandon();
		workSessionRepository.saveAndFlush(session);
	}
}
