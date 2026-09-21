package com.sikich.pps.tracking.skipreason;

public enum SkipReason {

	NO_TIME("No time"),
	TIRED("Tired"),
	TOO_HARD("Too hard"),
	DID_NOT_KNOW_WHAT_TO_DO("Didn't know what to do"),
	FORGOT("Forgot"),
	LOW_MOTIVATION("Low motivation"),
	OTHER("Other");

	private final String label;

	SkipReason(String label) {
		this.label = label;
	}

	public String getLabel() {
		return label;
	}
}
