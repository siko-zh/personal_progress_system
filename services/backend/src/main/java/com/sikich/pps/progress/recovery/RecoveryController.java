package com.sikich.pps.progress.recovery;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.sikich.pps.progress.recovery.dto.RecoveryStatusResponse;
import com.sikich.pps.shared.security.CurrentUser;

@RestController
@RequestMapping("/api/v1/recovery")
public class RecoveryController {

	private final RecoveryService recoveryService;
	private final CurrentUser currentUser;

	public RecoveryController(RecoveryService recoveryService, CurrentUser currentUser) {
		this.recoveryService = recoveryService;
		this.currentUser = currentUser;
	}

	@GetMapping("/status")
	public RecoveryStatusResponse status() {
		return recoveryService.status(currentUser.id());
	}
}
