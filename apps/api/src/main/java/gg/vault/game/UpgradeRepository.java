package gg.vault.game;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface UpgradeRepository extends JpaRepository<Upgrade, UUID> {

    @Query("select u from Upgrade u where u.userId = :userId and (:before is null or u.createdAt < :before) order by u.createdAt desc")
    List<Upgrade> page(UUID userId, Instant before, Limit limit);
}
