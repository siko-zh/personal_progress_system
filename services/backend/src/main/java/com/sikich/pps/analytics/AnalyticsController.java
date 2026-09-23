package com.sikich.pps.analytics;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.sikich.pps.analytics.dto.SkipReasonStat;
import com.sikich.pps.analytics.dto.WeeklyReportFullResponse;
import com.sikich.pps.analytics.pattern.PatternService;
import com.sikich.pps.analytics.pattern.dto.PatternResponse;
import com.sikich.pps.shared.security.CurrentUser;

@RestController
@RequestMapping("/api/v1/analytics")
public class AnalyticsController {

	private final WeeklyReportAssemblyService assemblyService;
	private final PatternService patternService;
	private final SkipReasonService skipReasonService;
	private final CurrentUser currentUser;

	public AnalyticsController(WeeklyReportAssemblyService assemblyService, PatternService patternService,
			SkipReasonService skipReasonService, CurrentUser currentUser) {
		this.assemblyService = assemblyService;
		this.patternService = patternService;
		this.skipReasonService = skipReasonService;
		this.currentUser = currentUser;
	}

	@GetMapping("/weekly")
	public WeeklyReportFullResponse weekly(
			@RequestParam(defaultValue = "0") int weekOffset) {
		return assemblyService.weeklyReport(currentUser.id(), weekOffset);
	}

	@GetMapping("/patterns")
	public List<PatternResponse> patterns() {
		return patternService.detectPatterns(currentUser.id());
	}

	@GetMapping("/skip-reasons")
	public List<SkipReasonStat> skipReasons() {
		return skipReasonService.skipReasons(currentUser.id());
	}
}
