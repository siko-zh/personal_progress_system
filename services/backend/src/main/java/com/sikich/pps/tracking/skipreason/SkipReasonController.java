package com.sikich.pps.tracking.skipreason;

import java.util.Arrays;
import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/skip-reasons")
public class SkipReasonController {

	@GetMapping
	public List<SkipReasonResponse> list() {
		return Arrays.stream(SkipReason.values())
				.map(SkipReasonResponse::from)
				.toList();
	}
}
