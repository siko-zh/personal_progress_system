package com.sikich.pps.planning.area;

import java.util.UUID;

public class AreaNotFoundException extends RuntimeException {

	public AreaNotFoundException(UUID id) {
		super("Area not found: " + id);
	}
}
