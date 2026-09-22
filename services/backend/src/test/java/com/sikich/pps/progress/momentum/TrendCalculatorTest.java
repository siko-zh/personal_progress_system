package com.sikich.pps.progress.momentum;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.List;

import org.junit.jupiter.api.Test;

class TrendCalculatorTest {

	@Test
	void averagesLastWindowValues() {
		assertEquals(20.0, TrendCalculator.average(List.of(10, 20, 30), 3), 0.001);
		assertEquals(25.0, TrendCalculator.average(List.of(10, 20, 30), 2), 0.001);
	}

	@Test
	void windowLargerThanDataAveragesAllAvailable() {
		assertEquals(20.0, TrendCalculator.average(List.of(10, 20, 30), 30), 0.001);
	}

	@Test
	void singleBadDayDoesNotCollapseTrend() {
		double trend = TrendCalculator.average(List.of(80, 80, 80, 0, 80, 80, 80), 7);

		assertEquals(68.571, trend, 0.001);
		assertEquals(true, trend > 60.0);
	}

	@Test
	void emptyDataScoresZero() {
		assertEquals(0.0, TrendCalculator.average(List.of(), 7), 0.001);
		assertEquals(0.0, TrendCalculator.average(null, 7), 0.001);
	}
}
