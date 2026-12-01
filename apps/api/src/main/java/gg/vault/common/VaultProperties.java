package gg.vault.common;

import java.util.Arrays;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "vault")
public record VaultProperties(
        String webUrl,
        String corsOrigins,
        String adminSteamIds,
        boolean allowDevLogin,
        /** Test-only switch; rate limiting is on unless explicitly disabled. */
        boolean disableRateLimit,
        Steam steam,
        String seedEncryptionKey,
        Catalog catalog,
        Pricing pricing,
        Payments payments,
        Game game,
        Withdrawals withdrawals) {

    public record Steam(String apiKey) {
        public boolean hasApiKey() {
            return apiKey != null && !apiKey.isBlank();
        }
    }

    public record Catalog(String snapshotPath, double officialCaseRtp, double customCaseRtp) {}

    public record Pricing(boolean syncEnabled, String syncCron) {}

    public record Payments(String provider, String webhookSecret, long minDepositCents, long maxDepositCents) {}

    public record Game(double upgradeHouseEdge, int maxOpenCount) {}

    public record Withdrawals(
            String provider,
            long manualReviewCents,
            long minDepositsCents,
            long tradeProtectionSeconds,
            long sandboxStepSeconds) {}

    public Set<String> adminSteamIdSet() {
        if (adminSteamIds == null || adminSteamIds.isBlank()) return Set.of();
        return Arrays.stream(adminSteamIds.split(",")).map(String::trim).filter(s -> !s.isEmpty()).collect(Collectors.toSet());
    }

    public List<String> corsOriginList() {
        return Arrays.stream(corsOrigins.split(",")).map(String::trim).filter(s -> !s.isEmpty()).toList();
    }
}
