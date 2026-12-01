package gg.vault.live;

import gg.vault.game.DropEvent;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.event.EventListener;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.listener.ChannelTopic;
import org.springframework.data.redis.listener.RedisMessageListenerContainer;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.socket.messaging.SessionConnectedEvent;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;
import tools.jackson.databind.json.JsonMapper;

/**
 * Live drop feed. Drops are fanned out through Redis pub/sub so every API instance
 * pushes them to its own WebSocket clients. The last drops are kept in a Redis list for initial page load.
 */
@Slf4j
@Service
public class LiveFeedService {

    static final String CHANNEL = "vault:live:drops";
    static final String RECENT_KEY = "vault:live:recent";
    static final String ONLINE_KEY = "vault:live:online";
    static final int RECENT_SIZE = 30;

    public record LiveDrop(UUID id, LiveUser user, LiveItem item, String source, String caseSlug, String caseImageUrl, String at) {}

    public record LiveUser(UUID id, String nickname, String avatarUrl) {}

    public record LiveItem(String name, String imageUrl, String rarityColor, int priceCents) {}

    private final StringRedisTemplate redis;
    private final SimpMessagingTemplate ws;
    private final JsonMapper json;
    private final String instanceId = UUID.randomUUID().toString();
    private final AtomicInteger localConnections = new AtomicInteger();

    public LiveFeedService(StringRedisTemplate redis, SimpMessagingTemplate ws, JsonMapper json) {
        this.redis = redis;
        this.ws = ws;
        this.json = json;
    }

    /** Runs only after the game transaction commits — never shows a drop that was rolled back. */
    @TransactionalEventListener
    public void onDrop(DropEvent e) {
        LiveDrop drop = new LiveDrop(e.id(), new LiveUser(e.userId(), e.nickname(), e.avatarUrl()),
                new LiveItem(e.itemName(), e.itemImageUrl(), e.rarityColor(), e.priceCents()), e.source(), e.caseSlug(), e.caseImageUrl(), e.at().toString());
        try {
            String payload = json.writeValueAsString(drop);
            redis.opsForList().leftPush(RECENT_KEY, payload);
            redis.opsForList().trim(RECENT_KEY, 0, RECENT_SIZE - 1);
            redis.convertAndSend(CHANNEL, payload);
        } catch (Exception ex) {
            log.warn("Failed to publish live drop: {}", ex.getMessage());
        }
    }

    void onRedisMessage(String payload) {
        ws.convertAndSend("/topic/drops", json.readValue(payload, LiveDrop.class));
    }

    public List<LiveDrop> recent() {
        List<String> raw = redis.opsForList().range(RECENT_KEY, 0, RECENT_SIZE - 1);
        return raw == null ? List.of() : raw.stream().map(s -> json.readValue(s, LiveDrop.class)).toList();
    }

    @EventListener
    public void connected(SessionConnectedEvent e) {
        localConnections.incrementAndGet();
    }

    @EventListener
    public void disconnected(SessionDisconnectEvent e) {
        localConnections.updateAndGet(v -> Math.max(0, v - 1));
    }

    /** Each instance reports "count:timestamp" into a hash; stale entries (dead instances) are ignored and pruned. */
    @Scheduled(fixedDelay = 10_000)
    public void heartbeat() {
        redis.opsForHash().put(ONLINE_KEY, instanceId, localConnections.get() + ":" + System.currentTimeMillis());
    }

    public long online() {
        long cutoff = System.currentTimeMillis() - 30_000;
        long total = 0;
        for (var e : redis.opsForHash().entries(ONLINE_KEY).entrySet()) {
            String[] parts = String.valueOf(e.getValue()).split(":");
            if (parts.length == 2 && Long.parseLong(parts[1]) >= cutoff) total += Long.parseLong(parts[0]);
            else redis.opsForHash().delete(ONLINE_KEY, e.getKey());
        }
        return Math.max(total, localConnections.get());
    }

    @Configuration
    static class RedisSubscription {
        @Bean
        RedisMessageListenerContainer liveFeedListener(RedisConnectionFactory factory, LiveFeedService feed) {
            RedisMessageListenerContainer c = new RedisMessageListenerContainer();
            c.setConnectionFactory(factory);
            c.addMessageListener((message, pattern) -> feed.onRedisMessage(new String(message.getBody(), java.nio.charset.StandardCharsets.UTF_8)), new ChannelTopic(CHANNEL));
            return c;
        }
    }
}
