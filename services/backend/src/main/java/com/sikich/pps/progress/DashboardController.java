package com.sikich.pps.progress;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.sikich.pps.progress.dto.DashboardTodayResponse;
import com.sikich.pps.shared.security.CurrentUser;

@RestController
@RequestMapping("/api/v1/dashboard")
public class DashboardController {

	private final DashboardService dashboardService;
	private final CurrentUser currentUser;

	public DashboardController(DashboardService dashboardService, CurrentUser currentUser) {
		this.dashboardService = dashboardService;
		this.currentUser = currentUser;
	}

	@GetMapping("/today")
	public DashboardTodayResponse today() {
		return dashboardService.today(currentUser.id());
	}
}
