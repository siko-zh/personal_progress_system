package com.sikich.pps.planning.ai;

import java.util.UUID;

import jakarta.validation.Valid;

import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.sikich.pps.planning.ai.dto.AvailabilityParseRequest;
import com.sikich.pps.planning.ai.dto.AvailabilityProposalResponse;
import com.sikich.pps.planning.ai.dto.HabitProposalRequest;
import com.sikich.pps.planning.ai.dto.HabitProposalResponse;
import com.sikich.pps.shared.security.CurrentUser;

@RestController
@RequestMapping("/api/v1/ai")
public class AiController {

	private final HabitProposalService habitProposalService;
	private final AvailabilityProposalService availabilityProposalService;
	private final CurrentUser currentUser;

	public AiController(HabitProposalService habitProposalService,
			AvailabilityProposalService availabilityProposalService, CurrentUser currentUser) {
		this.habitProposalService = habitProposalService;
		this.availabilityProposalService = availabilityProposalService;
		this.currentUser = currentUser;
	}

	@PostMapping("/habit-proposals")
	public HabitProposalResponse proposeHabit(@Valid @RequestBody HabitProposalRequest request) {
		return habitProposalService.proposeHabit(currentUser.id(), request);
	}

	@PostMapping("/availability-parse")
	public AvailabilityProposalResponse parseAvailability(
			@Valid @RequestBody AvailabilityParseRequest request) {
		return availabilityProposalService.parseAvailability(request);
	}
}
