package gg.vault.audit;

import java.util.List;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

interface AuditLogRepository extends JpaRepository<AuditLog, Long> {
    @Query("select a from AuditLog a where a.id < :cursor order by a.id desc")
    List<AuditLog> page(long cursor, Limit limit);

    @Query("select a from AuditLog a where a.id < :cursor and a.entityType = :entityType order by a.id desc")
    List<AuditLog> pageByType(long cursor, String entityType, Limit limit);
}
