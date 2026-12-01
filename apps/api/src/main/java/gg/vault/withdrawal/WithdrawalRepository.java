package gg.vault.withdrawal;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

interface WithdrawalRepository extends JpaRepository<Withdrawal, UUID> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select w from Withdrawal w where w.id = :id")
    Optional<Withdrawal> lock(UUID id);

    @Query(value = """
            SELECT id FROM withdrawals
            WHERE status IN ('REQUESTED','PURCHASING','SENT','PROTECTION_WINDOW') AND next_action_at <= :now
            ORDER BY next_action_at LIMIT :limit""", nativeQuery = true)
    List<UUID> dueIds(Instant now, int limit);

    List<Withdrawal> findByUserIdOrderByCreatedAtDesc(UUID userId, Limit limit);

    @Query("select w from Withdrawal w where (:status is null or w.status = :status) order by w.createdAt desc")
    List<Withdrawal> adminList(Withdrawal.Status status, Limit limit);
}
