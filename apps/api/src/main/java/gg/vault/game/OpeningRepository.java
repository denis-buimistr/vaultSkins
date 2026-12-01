package gg.vault.game;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface OpeningRepository extends JpaRepository<Opening, UUID> {

    @Query("select o from Opening o where o.userId = :userId and (:before is null or o.createdAt < :before) order by o.createdAt desc")
    List<Opening> page(UUID userId, Instant before, Limit limit);

    @Query("select o from Opening o where o.itemPriceCents >= :minCents order by o.createdAt desc")
    List<Opening> recentTopDrops(int minCents, Limit limit);
}
