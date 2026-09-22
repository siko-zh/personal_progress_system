package com.sikich.pps.planning.ai;

public class ProposalExpiredException extends RuntimeException {

	public ProposalExpiredException() {
		super("Plan proposal has expired");
	}
}
