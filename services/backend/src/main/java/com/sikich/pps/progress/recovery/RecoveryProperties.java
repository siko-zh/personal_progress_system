package com.sikich.pps.progress.recovery;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app.recovery")
public class RecoveryProperties {

	private int momentumThreshold = 40;

	private int windowDays = 3;

	private double baselineRatio = 0.5;

	private int skippedTasksThreshold = 3;

	private int minActiveDays = 3;

	public int getMomentumThreshold() {
		return momentumThreshold;
	}

	public void setMomentumThreshold(int momentumThreshold) {
		this.momentumThreshold = momentumThreshold;
	}

	public int getWindowDays() {
		return windowDays;
	}

	public void setWindowDays(int windowDays) {
		this.windowDays = windowDays;
	}

	public double getBaselineRatio() {
		return baselineRatio;
	}

	public void setBaselineRatio(double baselineRatio) {
		this.baselineRatio = baselineRatio;
	}

	public int getSkippedTasksThreshold() {
		return skippedTasksThreshold;
	}

	public void setSkippedTasksThreshold(int skippedTasksThreshold) {
		this.skippedTasksThreshold = skippedTasksThreshold;
	}

	public int getMinActiveDays() {
		return minActiveDays;
	}

	public void setMinActiveDays(int minActiveDays) {
		this.minActiveDays = minActiveDays;
	}
}
