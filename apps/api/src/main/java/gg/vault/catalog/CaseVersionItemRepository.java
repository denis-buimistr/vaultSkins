package gg.vault.catalog;

import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

interface CaseVersionItemRepository extends JpaRepository<CaseVersionItem, CaseVersionItem.Key> {
    List<CaseVersionItem> findByCaseVersionIdOrderByPositionAsc(UUID caseVersionId);

    List<CaseVersionItem> findByCaseVersionIdIn(Collection<UUID> versionIds);
}
