package com.sikich.pps.planning.availability;

import java.util.UUID;

public class AvailabilityNotFoundException extends RuntimeException {

	public AvailabilityNotFoundException(UUID id) {
		super("Availability entry not found: " + id);
	}
}
