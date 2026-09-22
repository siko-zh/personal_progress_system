package com.sikich.pps.progress.momentum;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

class MomentumCalculatorTest {

	private final MomentumCalculator calculator = new MomentumCalculator(new MomentumProperties());

	@Test
	void calculatesDocumentedExample() {
		DailyMomentum result = calculator.calculate(new DailyMomentumInput(150, 1, 3, 5, 0, false));

		assertEquals(31.25, result.workScore(), 0.001);
		assertEquals(8.333, result.goalScore(), 0.001);
		assertEquals(10.714, result.consistencyScore(), 0.001);
		assertEquals(10.0, result.recoveryScore(), 0.001);
		assertEquals(60, result.score());
		assertTrue(result.minimumDayMaintained());
		assertEquals("1.0", result.algorithmVersion());
	}

	@Test
	void capsWorkScoreAtConfiguredMaximum() {
		DailyMomentum result = calculator.calculate(new DailyMomentumInput(600, 0, 0, 7, 0, false));

		assertEquals(50.0, result.workScore(), 0.001);
		assertEquals(0.0, result.goalScore(), 0.001);
	}

	@Test
	void emptyDayScoresZero() {
		DailyMomentum result = calculator.calculate(new DailyMomentumInput(0, 0, 3, 0, 0, false));

		assertEquals(0, result.score());
		assertFalse(result.minimumDayMaintained());
	}

	@Test
	void recoveryPenaltyGrowsWithInactiveStreak() {
		DailyMomentum oneMiss = calculator.calculate(new DailyMomentumInput(120, 1, 2, 6, 1, true));
		DailyMomentum fiveMisses = calculator.calculate(new DailyMomentumInput(120, 1, 2, 2, 5, true));

		assertEquals(8.0, oneMiss.recoveryScore(), 0.001);
		assertEquals(0.0, fiveMisses.recoveryScore(), 0.001);
	}

	@Test
	void habitEntryMaintainsMinimumDay() {
		DailyMomentum result = calculator.calculate(new DailyMomentumInput(10, 0, 2, 3, 0, true));

		assertTrue(result.minimumDayMaintained());
	}

	@Test
	void clampsNegativeInputs() {
		DailyMomentum result = calculator.calculate(new DailyMomentumInput(-5, -1, 2, -2, -1, false));

		assertEquals(0.0, result.recoveryScore(), 0.001);
		assertEquals(0.0, result.workScore(), 0.001);
		assertEquals(0, result.score());
	}
}
