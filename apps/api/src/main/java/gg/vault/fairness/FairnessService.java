package gg.vault.fairness;

import gg.vault.common.ApiException;
import gg.vault.common.Crypto;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class FairnessService {

    private final FairnessSeedRepository seeds;
    private final Crypto crypto;

    /** A roll that consumed one nonce of the user's active seed. */
    public record Roll(UUID seedId, String serverSeedHash, String clientSeed, int nonce, double value) {}

    public record SeedState(String serverSeedHash, String clientSeed, int nonce, RevealedSeed previous) {}

    public record RevealedSeed(UUID id, String serverSeed, String serverSeedHash, String clientSeed, int finalNonce, Instant revealedAt) {}

    /**
     * Consumes the next nonce of the user's active seed. MUST be called inside the caller's
     * transaction: the seed row is locked, so concurrent games get distinct nonces.
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public Roll nextRoll(UUID userId) {
        FairnessSeed seed = seeds.findActiveForUpdate(userId).orElseGet(() -> seeds.saveAndFlush(newSeed(userId, Crypto.randomHex(8))));
        int nonce = seed.getNonce();
        double value = Fairness.computeRoll(crypto.decrypt(seed.getServerSeedEnc()), seed.getClientSeed(), nonce);
        seed.setNonce(nonce + 1);
        return new Roll(seed.getId(), seed.getServerSeedHash(), seed.getClientSeed(), nonce, value);
    }

    @Transactional
    public SeedState state(UUID userId) {
        FairnessSeed active = seeds.findByUserIdAndActiveTrue(userId).orElseGet(() -> seeds.save(newSeed(userId, Crypto.randomHex(8))));
        RevealedSeed previous = history(userId, 1).stream().findFirst().orElse(null);
        return new SeedState(active.getServerSeedHash(), active.getClientSeed(), active.getNonce(), previous);
    }

    /** Reveals the current server seed and starts a new pair. */
    @Transactional
    public SeedState rotate(UUID userId, String newClientSeed) {
        String client = sanitizeClientSeed(newClientSeed);
        seeds.findActiveForUpdate(userId).ifPresent(s -> {
            s.setActive(false);
            s.setRevealedAt(Instant.now());
            seeds.saveAndFlush(s);
        });
        seeds.saveAndFlush(newSeed(userId, client));
        return state(userId);
    }

    @Transactional(readOnly = true)
    public List<RevealedSeed> history(UUID userId, int limit) {
        return seeds.findByUserIdAndActiveFalseOrderByCreatedAtDesc(userId, Limit.of(limit)).stream()
                .map(s -> new RevealedSeed(s.getId(), crypto.decrypt(s.getServerSeedEnc()), s.getServerSeedHash(), s.getClientSeed(), s.getNonce(), s.getRevealedAt()))
                .toList();
    }

    private FairnessSeed newSeed(UUID userId, String clientSeed) {
        String serverSeed = Crypto.randomHex(32);
        FairnessSeed s = new FairnessSeed();
        s.setUserId(userId);
        s.setServerSeedEnc(crypto.encrypt(serverSeed));
        s.setServerSeedHash(Fairness.hashServerSeed(serverSeed));
        s.setClientSeed(clientSeed);
        s.setNonce(0);
        s.setActive(true);
        return s;
    }

    static String sanitizeClientSeed(String raw) {
        if (raw == null || raw.isBlank()) return Crypto.randomHex(8);
        String s = raw.trim();
        if (s.length() > 64 || !s.matches("[A-Za-z0-9_\\-.]+")) {
            throw new ApiException("INVALID_CLIENT_SEED", "Client seed must be 1-64 chars: letters, digits, _ - .");
        }
        return s;
    }
}
