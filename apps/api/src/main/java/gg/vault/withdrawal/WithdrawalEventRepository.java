package gg.vault.withdrawal;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

interface WithdrawalEventRepository extends JpaRepository<WithdrawalEvent, Long> {
    List<WithdrawalEvent> findByWithdrawalIdOrderByIdAsc(UUID withdrawalId);
}
