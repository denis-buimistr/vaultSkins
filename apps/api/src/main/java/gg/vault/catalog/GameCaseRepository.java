package gg.vault.catalog;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

interface GameCaseRepository extends JpaRepository<GameCase, UUID> {
    Optional<GameCase> findBySlug(String slug);

    List<GameCase> findByStatusOrderBySortOrderAscNameAsc(GameCase.Status status);

    List<GameCase> findAllByOrderBySortOrderAscNameAsc();

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from GameCase c where c.id = :id")
    Optional<GameCase> findForUpdate(UUID id);
}
