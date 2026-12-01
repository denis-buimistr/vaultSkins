package gg.vault.inventory;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

interface InventoryRepository extends JpaRepository<InventoryItem, UUID> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select i from InventoryItem i where i.userId = :userId and i.id in :ids")
    List<InventoryItem> lockByIds(UUID userId, Collection<UUID> ids);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select i from InventoryItem i where i.userId = :userId and i.status = :status")
    List<InventoryItem> lockAllWithStatus(UUID userId, InventoryItem.Status status);

    @Query("""
            select i from InventoryItem i
            where i.userId = :userId and (:status is null or i.status = :status) and (:before is null or i.createdAt < :before)
            order by i.createdAt desc""")
    List<InventoryItem> page(UUID userId, InventoryItem.Status status, Instant before, Limit limit);

    long countByUserIdAndStatus(UUID userId, InventoryItem.Status status);
}
