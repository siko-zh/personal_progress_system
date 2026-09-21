package com.sikich.pps.tracking.skipreason;

public record SkipReasonResponse(String code, String label) {

	public static SkipReasonResponse from(SkipReason reason) {
		return new SkipReasonResponse(reason.name(), reason.getLabel());
	}
}
