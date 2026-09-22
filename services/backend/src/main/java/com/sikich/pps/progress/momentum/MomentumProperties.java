package com.sikich.pps.progress.momentum;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app.momentum")
public class MomentumProperties {

	private double workWeight = 50.0;

	private double goalWeight = 25.0;

	private double consistencyWeight = 15.0;

	private double recoveryWeight = 10.0;

	private int workCapMinutes = 240;

	private int minimumDayMinutes = 60;

	private int recoveryPenaltyPerDay = 2;

	private String algorithmVersion = "1.0";

	public double getWorkWeight() {
		return workWeight;
	}

	public void setWorkWeight(double workWeight) {
		this.workWeight = workWeight;
	}

	public double getGoalWeight() {
		return goalWeight;
	}

	public void setGoalWeight(double goalWeight) {
		this.goalWeight = goalWeight;
	}

	public double getConsistencyWeight() {
		return consistencyWeight;
	}

	public void setConsistencyWeight(double consistencyWeight) {
		this.consistencyWeight = consistencyWeight;
	}

	public double getRecoveryWeight() {
		return recoveryWeight;
	}

	public void setRecoveryWeight(double recoveryWeight) {
		this.recoveryWeight = recoveryWeight;
	}

	public int getWorkCapMinutes() {
		return workCapMinutes;
	}

	public void setWorkCapMinutes(int workCapMinutes) {
		this.workCapMinutes = workCapMinutes;
	}

	public int getMinimumDayMinutes() {
		return minimumDayMinutes;
	}

	public void setMinimumDayMinutes(int minimumDayMinutes) {
		this.minimumDayMinutes = minimumDayMinutes;
	}

	public int getRecoveryPenaltyPerDay() {
		return recoveryPenaltyPerDay;
	}

	public void setRecoveryPenaltyPerDay(int recoveryPenaltyPerDay) {
		this.recoveryPenaltyPerDay = recoveryPenaltyPerDay;
	}

	public String getAlgorithmVersion() {
		return algorithmVersion;
	}

	public void setAlgorithmVersion(String algorithmVersion) {
		this.algorithmVersion = algorithmVersion;
	}
}
