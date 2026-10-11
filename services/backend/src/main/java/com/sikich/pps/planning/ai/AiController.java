package com.sikich.pps.planning.ai;

import java.util.List;
import java.util.UUID;

import jakarta.validation.Valid;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.sikich.pps.planning.ai.dto.AvailabilityParseRequest;
import com.sikich.pps.planning.ai.dto.AvailabilityProposalResponse;
import com.sikich.pps.planning.ai.dto.ChangeProposalRequest;
import com.sikich.pps.planning.ai.dto.ChangeProposalResponse;
import com.sikich.pps.planning.ai.dto.HabitProposalRequest;
import com.sikich.pps.planning.ai.dto.HabitProposalResponse;
import com.sikich.pps.planning.ai.dto.NaturalLanguagePlanRequest;
import com.sikich.pps.planning.ai.dto.NaturalLanguagePlanResponse;
import com.sikich.pps.planning.ai.dto.SuggestionResponse;
import com.sikich.pps.shared.security.CurrentUser;

@RestController
@RequestMapping("/api/v1/ai")
public class AiController {

	private final HabitProposalService habitProposalService;
	private final AvailabilityProposalService availabilityProposalService;
	private final ChangeProposalService changeProposalService;
	private final SuggestionService suggestionService;
	private final NaturalLanguagePlanService naturalLanguagePlanService;
	private final CurrentUser currentUser;

	public AiController(HabitProposalService habitProposalService,
			AvailabilityProposalService availabilityProposalService,
			ChangeProposalService changeProposalService,
			SuggestionService suggestionService, NaturalLanguagePlanService naturalLanguagePlanService,
			CurrentUser currentUser) {
		this.habitProposalService = habitProposalService;
		this.availabilityProposalService = availabilityProposalService;
		this.changeProposalService = changeProposalService;
		this.suggestionService = suggestionService;
		this.naturalLanguagePlanService = naturalLanguagePlanService;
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

	@PostMapping("/change-proposals")
	public ChangeProposalResponse proposeChange(@Valid @RequestBody ChangeProposalRequest request) {
		return changeProposalService.proposeChange(currentUser.id(), request);
	}

	@PostMapping("/plan-proposals")
	public NaturalLanguagePlanResponse proposePlan(
			@Valid @RequestBody NaturalLanguagePlanRequest request) {
		return naturalLanguagePlanService.propose(currentUser.id(), request);
	}

	@PostMapping("/change-proposals/{id}/confirm")
	public ChangeProposalResponse confirmChange(@PathVariable UUID id) {
		return changeProposalService.confirmChange(currentUser.id(), id);
	}

	@PostMapping("/change-proposals/{id}/reject")
	public ChangeProposalResponse rejectChange(@PathVariable UUID id) {
		return changeProposalService.rejectChange(currentUser.id(), id);
	}

	@GetMapping("/suggestions")
	public List<SuggestionResponse> listSuggestions() {
		return suggestionService.refreshSuggestions(currentUser.id());
	}

	@PostMapping("/suggestions/{id}/accept")
	public SuggestionResponse acceptSuggestion(@PathVariable UUID id) {
		return suggestionService.acceptSuggestion(currentUser.id(), id);
	}

	@PostMapping("/suggestions/{id}/reject")
	public SuggestionResponse rejectSuggestion(@PathVariable UUID id) {
		return suggestionService.rejectSuggestion(currentUser.id(), id);
	}
}
