package com.sikich.pps.progress.dto;

import java.time.LocalDate;
import java.util.List;

import com.sikich.pps.progress.HeatmapMetric;

public record HeatmapResponse(
		HeatmapMetric metric,
		LocalDate from,
		LocalDate to,
		List<HeatmapDay> days) {
}
