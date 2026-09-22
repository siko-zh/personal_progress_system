package com.sikich.pps.progress.momentum;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.UUID;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import com.sikich.pps.identity.user.UserRepository;

@Component
public class MomentumSnapshotJob {

	private final MomentumSnapshotService snapshotService;
	private final UserRepository userRepository;

	public MomentumSnapshotJob(MomentumSnapshotService snapshotService, UserRepository userRepository) {
		this.snapshotService = snapshotService;
		this.userRepository = userRepository;
	}

	@Scheduled(cron = "0 0 1 * * *", zone = "UTC")
	public void snapshotYesterday() {
		userRepository.findAll().forEach(user -> {
			ZoneId zone = ZoneId.of(user.getTimezone());
			LocalDate yesterday = LocalDate.now(zone).minusDays(1);
			snapshotService.computeSnapshot(user.getId(), yesterday);
		});
	}

	public MomentumSnapshot snapshotForUserOn(UUID userId, LocalDate date) {
		return snapshotService.computeSnapshot(userId, date);
	}
}
