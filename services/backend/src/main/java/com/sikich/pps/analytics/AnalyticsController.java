package com.sikich.pps.analytics;

import java.util.UUID;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.sikich.pps.analytics.dto.WeeklyReportFullResponse;
import com.sikich.pps.shared.security.CurrentUser;

@RestController
@RequestMapping("/api/v1/analytics")
public class AnalyticsController {

	private final WeeklyReportAssemblyService assemblyService;
	private final CurrentUser currentUser;

	public AnalyticsController(WeeklyReportAssemblyService assemblyService, CurrentUser currentUser) {
		this.assemblyService = assemblyService;
		this.currentUser = currentUser;
	}

	@GetMapping("/weekly")
	public WeeklyReportFullResponse weekly(
			@RequestParam(defaultValue = "0") int weekOffset) {
		return assemblyService.weeklyReport(currentUser.id(), weekOffset);
	}
}
