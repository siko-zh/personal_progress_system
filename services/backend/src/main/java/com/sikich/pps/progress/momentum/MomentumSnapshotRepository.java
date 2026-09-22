package com.sikich.pps.progress.momentum;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface MomentumSnapshotRepository extends JpaRepository<MomentumSnapshot, UUID> {

	Optional<MomentumSnapshot> findByUserIdAndLocalDate(UUID userId, LocalDate localDate);

	List<MomentumSnapshot> findAllByUserIdAndLocalDateBetweenOrderByLocalDateAsc(
			UUID userId, LocalDate from, LocalDate to);
}
