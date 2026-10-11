package com.sikich.pps.planning.calendar;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import com.sikich.pps.planning.availability.AvailabilityKind;
import com.sikich.pps.planning.availability.AvailabilityRule;
import com.sikich.pps.planning.availability.AvailabilitySource;
import com.sikich.pps.planning.availability.FixedCommitment;

class PlanningConstraintEngineTest {

	private static final UUID USER_ID = UUID.randomUUID();
	private static final LocalDate MONDAY = LocalDate.of(2026, 9, 28);
	private static final ZoneId ZONE = ZoneId.of("Asia/Almaty");
	private final PlanningConstraintEngine engine = new PlanningConstraintEngine();

	@Test
	void subtractsFixedCommitmentFromAvailability() {
		AvailabilityRule availability = available(8, 0, 18, 0);
		FixedCommitment fixed = new FixedCommitment(UUID.randomUUID(), USER_ID, "University",
				MONDAY, null, LocalTime.of(9, 0), LocalTime.of(12, 0), AvailabilitySource.MANUAL);

		List<PlanningWindow> windows = engine.freeWindows(
				MONDAY, ZONE, List.of(availability), List.of(fixed), List.of(), null);

		assertEquals(2, windows.size());
		assertEquals(LocalTime.of(8, 0), windows.get(0).startTime());
		assertEquals(LocalTime.of(9, 0), windows.get(0).endTime());
		assertEquals(LocalTime.of(12, 0), windows.get(1).startTime());
		assertEquals(LocalTime.of(18, 0), windows.get(1).endTime());
	}

	@Test
	void rejectsCollisionAndPlacementPastAvailabilityBoundary() {
		AvailabilityRule availability = available(8, 0, 21, 30);
		FixedCommitment fixed = new FixedCommitment(UUID.randomUUID(), USER_ID, "Training",
				MONDAY, null, LocalTime.of(18, 0), LocalTime.of(20, 0), AvailabilitySource.MANUAL);

		assertFalse(engine.canPlace(MONDAY, LocalTime.of(19, 0), LocalTime.of(20, 0), ZONE,
				List.of(availability), List.of(fixed), List.of(), null));
		assertFalse(engine.canPlace(MONDAY, LocalTime.of(22, 0), LocalTime.of(22, 20), ZONE,
				List.of(availability), List.of(), List.of(), null));
		assertTrue(engine.canPlace(MONDAY, LocalTime.of(20, 10), LocalTime.of(20, 30), ZONE,
				List.of(availability), List.of(fixed), List.of(), null));
	}

	@Test
	void exposesWindowSizeForNormalMinimumAndNothingFitsDecisions() {
		PlanningWindow ninety = engine.freeWindows(MONDAY, ZONE,
				List.of(available(13, 0, 14, 30)), List.of(), List.of(), null).getFirst();
		PlanningWindow twentyFive = engine.freeWindows(MONDAY, ZONE,
				List.of(available(15, 0, 15, 25)), List.of(), List.of(), null).getFirst();
		PlanningWindow ten = engine.freeWindows(MONDAY, ZONE,
				List.of(available(16, 0, 16, 10)), List.of(), List.of(), null).getFirst();

		assertTrue(ninety.durationMinutes() >= 60);
		assertTrue(twentyFive.durationMinutes() >= 20 && twentyFive.durationMinutes() < 60);
		assertTrue(ten.durationMinutes() < 20);
	}

	private AvailabilityRule available(int startHour, int startMinute, int endHour, int endMinute) {
		return new AvailabilityRule(UUID.randomUUID(), USER_ID, 1,
				LocalTime.of(startHour, startMinute), LocalTime.of(endHour, endMinute),
				AvailabilityKind.AVAILABLE, AvailabilitySource.MANUAL);
	}
}
