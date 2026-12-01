package gg.vault.audit;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

@Service
@RequiredArgsConstructor
public class AuditService {

    public record AuditDto(Long id, UUID actorUserId, String action, String entityType, String entityId, Map<String, Object> data, String ip, java.time.Instant createdAt) {}

    public record AuditPage(List<AuditDto> items, String nextCursor) {}

    private final AuditLogRepository repo;
    private final JsonMapper json;

    @Transactional
    public void log(UUID actor, String action, String entityType, String entityId, Map<String, Object> data, String ip) {
        AuditLog a = new AuditLog();
        a.setActorUserId(actor);
        a.setAction(action);
        a.setEntityType(entityType);
        a.setEntityId(entityId);
        a.setData(data == null || data.isEmpty() ? null : json.writeValueAsString(data));
        a.setIp(ip);
        repo.save(a);
    }

    @Transactional(readOnly = true)
    @SuppressWarnings("unchecked")
    public AuditPage list(Long cursor, String entityType) {
        int limit = 50;
        long c = cursor == null ? Long.MAX_VALUE : cursor;
        List<AuditLog> rows = entityType == null || entityType.isBlank() ? repo.page(c, Limit.of(limit + 1)) : repo.pageByType(c, entityType, Limit.of(limit + 1));
        List<AuditDto> items = rows.stream().limit(limit)
                .map(a -> new AuditDto(a.getId(), a.getActorUserId(), a.getAction(), a.getEntityType(), a.getEntityId(),
                        a.getData() == null ? null : json.readValue(a.getData(), Map.class), a.getIp(), a.getCreatedAt()))
                .toList();
        return new AuditPage(items, rows.size() > limit ? String.valueOf(rows.get(limit - 1).getId()) : null);
    }
}
