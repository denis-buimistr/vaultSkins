package gg.vault.game;

import gg.vault.catalog.CatalogDtos.ItemDto;
import gg.vault.common.ApiException;
import gg.vault.common.RateLimit;
import gg.vault.fairness.Fairness;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Public verifier: recomputes a case opening from revealed seeds against an immutable case version.
 * The same algorithm runs client-side in the browser (packages/shared), so users don't have to trust this endpoint.
 */
@RestController
@RequiredArgsConstructor
public class VerifyController {

    private final JdbcTemplate jdbc;

    public record VerifyResult(boolean seedMatchesHash, String computedHash, double roll, int ticket, ItemDto item) {}

    @GetMapping("/fairness/verify")
    @RateLimit(limit = 60, windowSeconds = 60)
    public VerifyResult verify(
            @RequestParam String serverSeed,
            @RequestParam(required = false) String serverSeedHash,
            @RequestParam String clientSeed,
            @RequestParam int nonce,
            @RequestParam UUID caseVersionId) {
        if (serverSeed.length() > 128 || clientSeed.length() > 64) throw new ApiException("VALIDATION_ERROR", "Invalid input");
        var rows = jdbc.queryForList("""
                SELECT cvi.weight, i.id, i.market_hash_name, i.name, i.weapon, i.skin, i.wear, i.stat_trak, i.rarity, i.image_url, i.price_cents
                FROM case_version_items cvi JOIN items i ON i.id = cvi.item_id
                WHERE cvi.case_version_id = ? ORDER BY cvi.position""", caseVersionId);
        if (rows.isEmpty()) throw ApiException.notFound("Case version");
        int[] weights = rows.stream().mapToInt(r -> ((Number) r.get("weight")).intValue()).toArray();
        int total = java.util.Arrays.stream(weights).sum();
        double roll = Fairness.computeRoll(serverSeed, clientSeed, nonce);
        var r = rows.get(Fairness.pickWeighted(weights, roll));
        String rarity = (String) r.get("rarity");
        ItemDto item = new ItemDto((UUID) r.get("id"), (String) r.get("market_hash_name"), (String) r.get("name"), (String) r.get("weapon"),
                (String) r.get("skin"), (String) r.get("wear"), (Boolean) r.get("stat_trak"), rarity,
                gg.vault.catalog.CatalogDtos.RARITY_COLORS.getOrDefault(rarity, "#b0c3d9"), (String) r.get("image_url"), ((Number) r.get("price_cents")).intValue());
        String hash = Fairness.hashServerSeed(serverSeed);
        return new VerifyResult(serverSeedHash == null || hash.equalsIgnoreCase(serverSeedHash), hash, roll, Fairness.rollToTicket(roll, total), item);
    }
}
