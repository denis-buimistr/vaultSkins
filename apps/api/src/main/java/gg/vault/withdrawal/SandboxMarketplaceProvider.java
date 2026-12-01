package gg.vault.withdrawal;

import gg.vault.common.Crypto;
import gg.vault.common.VaultProperties;
import java.time.Duration;
import lombok.RequiredArgsConstructor;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

/**
 * Sandbox marketplace: simulates purchase → trade sent → accepted over time.
 * A trade URL token of "FAILTEST" simulates a failed delivery (for QA).
 */
@Component
@RequiredArgsConstructor
public class SandboxMarketplaceProvider implements MarketplaceProvider {

    public static final String ID = "sandbox";

    private final StringRedisTemplate redis;
    private final VaultProperties props;

    @Override
    public String id() {
        return ID;
    }

    @Override
    public String purchase(String marketHashName, int maxPriceCents, String tradeUrl, String idempotencyKey) {
        String idemKey = "vault:sbxmkt:idem:" + idempotencyKey;
        String existing = redis.opsForValue().get(idemKey);
        if (existing != null) return existing;
        String externalId = "sbxo_" + Crypto.randomToken(10);
        String value = System.currentTimeMillis() + "|" + (tradeUrl.endsWith("token=FAILTEST") ? "fail" : "ok");
        redis.opsForValue().set("vault:sbxmkt:order:" + externalId, value, Duration.ofDays(30));
        redis.opsForValue().set(idemKey, externalId, Duration.ofDays(30));
        return externalId;
    }

    @Override
    public DeliveryStatus status(String externalId) {
        String v = redis.opsForValue().get("vault:sbxmkt:order:" + externalId);
        if (v == null) return new DeliveryStatus(State.FAILED, "Order not found");
        String[] parts = v.split("\\|");
        long elapsed = System.currentTimeMillis() - Long.parseLong(parts[0]);
        long step = props.withdrawals().sandboxStepSeconds() * 1000;
        if (elapsed < step) return new DeliveryStatus(State.PENDING, null);
        if ("fail".equals(parts[1])) return new DeliveryStatus(State.FAILED, "Seller could not deliver (sandbox)");
        if (elapsed < 2 * step) return new DeliveryStatus(State.SENT, null);
        return new DeliveryStatus(State.ACCEPTED, null);
    }
}
