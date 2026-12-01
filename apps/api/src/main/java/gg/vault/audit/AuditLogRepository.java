package gg.vault.audit;

import java.util.List;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

interface AuditLogRepository extends JpaRepository<AuditLog, Long> {
    @Query("select a from AuditLog a where (:cursor is null or a.id < :cursor) and (:entityType is null or a.entityType = :entityType) order by a.id desc")
    List<AuditLog> page(Long cursor, String entityType, Limit limit);
}
