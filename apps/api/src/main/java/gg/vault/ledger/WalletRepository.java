package gg.vault.ledger;

import jakarta.persistence.LockModeType;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

interface WalletRepository extends JpaRepository<Wallet, UUID> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select w from Wallet w where w.userId = :userId")
    Optional<Wallet> findForUpdate(UUID userId);

    @Modifying
    @Query(value = "INSERT INTO wallets (user_id, balance_cents, updated_at) VALUES (:userId, 0, now()) ON CONFLICT DO NOTHING", nativeQuery = true)
    void ensure(UUID userId);
}
