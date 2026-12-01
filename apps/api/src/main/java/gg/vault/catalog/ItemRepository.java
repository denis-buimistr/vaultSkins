package gg.vault.catalog;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

interface ItemRepository extends JpaRepository<Item, UUID> {
    Optional<Item> findByMarketHashName(String marketHashName);

    List<Item> findByMarketHashNameIn(Collection<String> names);

    @Query("select i from Item i where (:q is null or lower(i.name) like lower(concat('%', :q, '%'))) and i.priceCents between :min and :max order by i.priceCents asc")
    List<Item> search(String q, int min, int max, Limit limit);
}
