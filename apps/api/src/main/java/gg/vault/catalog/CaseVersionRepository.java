package gg.vault.catalog;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

interface CaseVersionRepository extends JpaRepository<CaseVersion, UUID> {
    List<CaseVersion> findByCaseIdOrderByVersionDesc(UUID caseId);

    @Query("select coalesce(max(v.version), 0) from CaseVersion v where v.caseId = :caseId")
    int maxVersion(UUID caseId);
}
