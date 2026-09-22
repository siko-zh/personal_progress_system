package com.sikich.pps.progress;

import java.time.LocalDate;
import java.util.UUID;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.sikich.pps.progress.dto.HeatmapResponse;
import com.sikich.pps.progress.dto.MomentumDetailResponse;
import com.sikich.pps.shared.security.CurrentUser;

@RestController
@RequestMapping("/api/v1/progress")
public class ProgressController {

	private final HeatmapService heatmapService;
	private final MomentumDetailService momentumDetailService;
	private final CurrentUser currentUser;

	public ProgressController(HeatmapService heatmapService, MomentumDetailService momentumDetailService,
			CurrentUser currentUser) {
		this.heatmapService = heatmapService;
		this.momentumDetailService = momentumDetailService;
		this.currentUser = currentUser;
	}

	@GetMapping("/heatmap")
	public HeatmapResponse heatmap(
			@RequestParam(required = false) LocalDate from,
			@RequestParam(required = false) LocalDate to,
			@RequestParam(required = false) HeatmapMetric metric) {
		return heatmapService.heatmap(currentUser.id(), from, to, metric);
	}

	@GetMapping("/momentum")
	public MomentumDetailResponse momentum() {
		return momentumDetailService.currentMomentum(currentUser.id());
	}
}
