package gg.vault.payment;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

interface DepositRepository extends JpaRepository<Deposit, UUID> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select d from Deposit d where d.provider = :provider and d.externalId = :externalId")
    Optional<Deposit> lockByExternal(String provider, String externalId);

    List<Deposit> findByUserIdOrderByCreatedAtDesc(UUID userId, Limit limit);

    @Query("select coalesce(sum(d.amountCents), 0) from Deposit d where d.userId = :userId and d.status = gg.vault.payment.Deposit.Status.SUCCEEDED and d.completedAt > :since")
    long sumSucceededSince(UUID userId, Instant since);

    @Query("select d from Deposit d where (:status is null or d.status = :status) order by d.createdAt desc")
    List<Deposit> adminList(Deposit.Status status, Limit limit);
}
