package gg.vault.live;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
public class LiveController {

    private final LiveFeedService feed;
    private final JdbcTemplate jdbc;

    public record PublicStats(long openings, long upgrades, long users, long online) {}

    private volatile PublicStats cached;
    private volatile Instant cachedAt = Instant.EPOCH;

    @GetMapping("/live/recent")
    public List<LiveFeedService.LiveDrop> recent() {
        return feed.recent();
    }

    @GetMapping("/stats")
    public PublicStats stats() {
        if (cached == null || cachedAt.plus(Duration.ofSeconds(15)).isBefore(Instant.now())) {
            // reltuples-free exact counts are fine at this scale; switch to estimates when tables get large
            long openings = count("openings");
            long upgrades = count("upgrades");
            long users = count("users");
            cached = new PublicStats(openings, upgrades, users, 0);
            cachedAt = Instant.now();
        }
        return new PublicStats(cached.openings(), cached.upgrades(), cached.users(), feed.online());
    }

    private long count(String table) {
        Long v = jdbc.queryForObject("SELECT count(*) FROM " + table, Long.class);
        return v == null ? 0 : v;
    }
}
