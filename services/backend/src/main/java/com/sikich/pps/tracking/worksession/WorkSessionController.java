package com.sikich.pps.tracking.worksession;

import java.util.List;
import java.util.UUID;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.sikich.pps.shared.security.CurrentUser;
import com.sikich.pps.tracking.worksession.dto.CompleteSessionRequest;
import com.sikich.pps.tracking.worksession.dto.ManualSessionRequest;
import com.sikich.pps.tracking.worksession.dto.StartSessionRequest;
import com.sikich.pps.tracking.worksession.dto.WorkSessionListItem;
import com.sikich.pps.tracking.worksession.dto.WorkSessionResponse;

@RestController
@RequestMapping("/api/v1/work-sessions")
public class WorkSessionController {

	private final WorkSessionService workSessionService;
	private final CurrentUser currentUser;

	public WorkSessionController(WorkSessionService workSessionService, CurrentUser currentUser) {
		this.workSessionService = workSessionService;
		this.currentUser = currentUser;
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	public WorkSessionResponse start(
			@RequestBody(required = false) @Valid StartSessionRequest request) {
		return workSessionService.startSession(currentUser.id(), request != null ? request : new StartSessionRequest(null, null));
	}

	@GetMapping
	public List<WorkSessionListItem> list(@RequestParam(defaultValue = "50") int limit) {
		return workSessionService.listSessions(currentUser.id(), limit);
	}

	@PostMapping("/{id}/complete")
	public WorkSessionResponse complete(
			@PathVariable UUID id,
			@RequestBody(required = false) @Valid CompleteSessionRequest request) {
		return workSessionService.completeSession(
				currentUser.id(), id, request != null ? request : new CompleteSessionRequest(null, null));
	}

	@PostMapping("/{id}/abandon")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void abandon(@PathVariable UUID id) {
		workSessionService.abandonSession(currentUser.id(), id);
	}

	@PostMapping("/{id}/pause")
	public WorkSessionResponse pause(@PathVariable UUID id) {
		return workSessionService.pauseSession(currentUser.id(), id);
	}

	@PostMapping("/{id}/resume")
	public WorkSessionResponse resume(@PathVariable UUID id) {
		return workSessionService.resumeSession(currentUser.id(), id);
	}

	@PostMapping("/{id}/next-phase")
	public WorkSessionResponse nextPhase(@PathVariable UUID id) {
		return workSessionService.advancePhase(currentUser.id(), id);
	}

	@PostMapping("/manual")
	@ResponseStatus(HttpStatus.CREATED)
	public WorkSessionResponse createManual(
			@Valid @RequestBody ManualSessionRequest request) {
		return workSessionService.createManualSession(currentUser.id(), request);
	}
}
