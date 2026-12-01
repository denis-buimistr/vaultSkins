package gg.vault.fairness;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface FairnessSeedRepository extends JpaRepository<FairnessSeed, UUID> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from FairnessSeed s where s.userId = :userId and s.active = true")
    Optional<FairnessSeed> findActiveForUpdate(UUID userId);

    Optional<FairnessSeed> findByUserIdAndActiveTrue(UUID userId);

    List<FairnessSeed> findByUserIdAndActiveFalseOrderByCreatedAtDesc(UUID userId, Limit limit);
}
