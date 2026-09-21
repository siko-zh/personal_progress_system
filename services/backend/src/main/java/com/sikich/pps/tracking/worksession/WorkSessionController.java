package com.sikich.pps.tracking.worksession;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.sikich.pps.shared.security.CurrentUser;
import com.sikich.pps.tracking.worksession.dto.StartSessionRequest;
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
	public WorkSessionResponse start(@Valid @RequestBody StartSessionRequest request) {
		return workSessionService.startSession(currentUser.id(), request);
	}
}
