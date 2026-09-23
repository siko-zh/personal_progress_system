package com.sikich.pps.planning.area;

import java.util.List;
import java.util.UUID;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.sikich.pps.planning.area.dto.AreaResponse;
import com.sikich.pps.shared.security.CurrentUser;

@RestController
@RequestMapping("/api/v1/areas")
public class AreaController {

	private final AreaService areaService;
	private final CurrentUser currentUser;

	public AreaController(AreaService areaService, CurrentUser currentUser) {
		this.areaService = areaService;
		this.currentUser = currentUser;
	}

	@GetMapping
	public List<AreaResponse> list(@RequestParam(required = false) UUID goalId) {
		return areaService.listAreas(currentUser.id(), goalId);
	}

	@GetMapping("/{id}")
	public AreaResponse get(@PathVariable UUID id) {
		return areaService.getArea(currentUser.id(), id);
	}
}
