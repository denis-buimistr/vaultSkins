package gg.vault.catalog;

import gg.vault.common.VaultProperties;
import java.io.InputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock;
import org.brotli.dec.BrotliInputStream;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.json.JsonMapper;

/**
 * Refreshes item prices from Skinport's public API (cached by Skinport for 5 minutes, Brotli only).
 * Prices only affect displayed RTP/EV and buy-back value; published case prices never change silently.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class PriceSyncJob {

    private static final String URL = "https://api.skinport.com/v1/items?app_id=730&currency=USD&tradable=0";
    /** Ignore single-sync moves larger than this factor — protects against bad data. */
    private static final double MAX_JUMP = 3.0;

    private final VaultProperties props;
    private final JdbcTemplate jdbc;
    private final JsonMapper json;
    private final TransactionTemplate tx;
    private final CatalogService catalog;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();

    record SkinportItem(String market_hash_name, Double suggested_price, Double min_price) {}

    @Scheduled(cron = "${vault.pricing.sync-cron}")
    @SchedulerLock(name = "price-sync", lockAtMostFor = "PT10M")
    public void scheduled() {
        if (props.pricing().syncEnabled()) sync();
    }

    public int sync() {
        try {
            HttpRequest req = HttpRequest.newBuilder(URI.create(URL)).header("Accept-Encoding", "br").header("User-Agent", "vault-api/1.0").timeout(Duration.ofSeconds(60)).GET().build();
            HttpResponse<InputStream> res = http.send(req, HttpResponse.BodyHandlers.ofInputStream());
            if (res.statusCode() != 200) {
                log.warn("Skinport price sync failed: HTTP {}", res.statusCode());
                return 0;
            }
            InputStream body = res.headers().firstValue("content-encoding").map(e -> e.contains("br")).orElse(false) ? new BrotliInputStream(res.body()) : res.body();
            List<SkinportItem> list;
            try (body) {
                list = List.of(json.readValue(body, SkinportItem[].class));
            }
            Map<String, Integer> prices = new HashMap<>();
            for (SkinportItem s : list) {
                Double usd = s.suggested_price() != null ? s.suggested_price() : s.min_price();
                if (usd != null && usd > 0) prices.put(s.market_hash_name(), (int) Math.max(1, Math.round(usd * 100)));
            }
            Integer updated = tx.execute(st -> apply(prices));
            catalog.invalidate();
            log.info("Price sync: {} items updated", updated);
            return updated == null ? 0 : updated;
        } catch (Exception e) {
            log.warn("Skinport price sync error: {}", e.getMessage());
            return 0;
        }
    }

    private int apply(Map<String, Integer> prices) {
        List<Map<String, Object>> rows = jdbc.queryForList("SELECT id, market_hash_name, price_cents FROM items");
        int updated = 0;
        Instant now = Instant.now();
        for (Map<String, Object> r : rows) {
            Integer next = prices.get((String) r.get("market_hash_name"));
            int current = ((Number) r.get("price_cents")).intValue();
            if (next == null || next == current) continue;
            double ratio = (double) next / current;
            if (ratio > MAX_JUMP || ratio < 1 / MAX_JUMP) {
                log.warn("Skipping suspicious price move for {}: {} -> {}", r.get("market_hash_name"), current, next);
                continue;
            }
            jdbc.update("UPDATE items SET price_cents = ?, price_source = 'skinport', price_updated_at = ? WHERE id = ?", next, java.sql.Timestamp.from(now), r.get("id"));
            jdbc.update("INSERT INTO item_price_history (item_id, price_cents, source, observed_at) VALUES (?, ?, 'skinport', ?)", r.get("id"), next, java.sql.Timestamp.from(now));
            updated++;
        }
        return updated;
    }
}
