package com.sikich.pps.tracking.habit;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import jakarta.validation.Valid;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.sikich.pps.shared.security.CurrentUser;
import com.sikich.pps.tracking.habit.dto.HabitEntryRequest;
import com.sikich.pps.tracking.habit.dto.HabitEntryResponse;

@RestController
@RequestMapping("/api/v1/habits/{habitId}/entries")
public class HabitEntryController {

	private final HabitEntryService habitEntryService;
	private final CurrentUser currentUser;

	public HabitEntryController(HabitEntryService habitEntryService, CurrentUser currentUser) {
		this.habitEntryService = habitEntryService;
		this.currentUser = currentUser;
	}

	@PutMapping("/{localDate}")
	public HabitEntryResponse logEntry(
			@PathVariable UUID habitId,
			@PathVariable LocalDate localDate,
			@Valid @RequestBody HabitEntryRequest request) {
		return habitEntryService.logEntry(currentUser.id(), habitId, localDate, request);
	}

	@GetMapping
	public List<HabitEntryResponse> listEntries(
			@PathVariable UUID habitId,
			@RequestParam(required = false) LocalDate from,
			@RequestParam(required = false) LocalDate to) {
		return habitEntryService.listEntries(currentUser.id(), habitId, from, to);
	}
}
