package com.sikich.pps.analytics.baseline;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.annotation.Transactional;

import com.sikich.pps.analytics.baseline.dto.PersonalBaseline;
import com.sikich.pps.identity.user.User;
import com.sikich.pps.identity.user.UserRepository;
import com.sikich.pps.support.AbstractIntegrationTest;
import com.sikich.pps.tracking.worksession.TrackingMethod;
import com.sikich.pps.tracking.worksession.WorkSession;
import com.sikich.pps.tracking.worksession.WorkSessionRepository;

@Transactional
class BaselineServiceTest extends AbstractIntegrationTest {

	private static final ZoneId ZONE = ZoneId.of("Europe/Prague");

	@Autowired
	private BaselineService baselineService;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private WorkSessionRepository workSessionRepository;

	private User user;

	@BeforeEach
	void setupData() {
		user = userRepository.save(new User(
				UUID.randomUUID(),
				"baseline-" + UUID.randomUUID() + "@example.com",
				"hash",
				"Europe/Prague",
				"ru"));
	}

	@Test
	void averagesOverActiveDaysOnly() {
		LocalDate today = LocalDate.now(ZONE);
		completeSessionOn(today, 120);
		completeSessionOn(today.minusDays(1), 60);
		completeSessionOn(today.minusDays(10), 30);

		PersonalBaseline baseline = baselineService.baseline(user.getId());

		assertEquals(28, baseline.periodDays());
		assertEquals(3, baseline.activeDays());
		assertEquals(70.0, baseline.avgDailyMinutes(), 0.001);
		assertEquals(210, baseline.totalMinutes());
	}

	@Test
	void emptyHistoryScoresZero() {
		PersonalBaseline baseline = baselineService.baseline(user.getId());

		assertEquals(0, baseline.activeDays());
		assertEquals(0.0, baseline.avgDailyMinutes(), 0.001);
		assertEquals(0, baseline.totalMinutes());
	}

	@Test
	void ignoresActivityOutsideWindow() {
		completeSessionOn(LocalDate.now(ZONE).minusDays(40), 600);

		PersonalBaseline baseline = baselineService.baseline(user.getId());

		assertEquals(0, baseline.activeDays());
	}

	private void completeSessionOn(LocalDate date, int minutes) {
		var start = date.atTime(10, 0).atZone(ZONE).toInstant();
		WorkSession session = new WorkSession(
				UUID.randomUUID(), user.getId(), null, start, TrackingMethod.TIMER);
		session.complete(start.plus(minutes, ChronoUnit.MINUTES), null);
		workSessionRepository.saveAndFlush(session);
	}
}
