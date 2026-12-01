package gg.vault.catalog;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;

/** Case & upgrade economics. Money in integer cents, odds as integer weights. Mirrors packages/shared/src/economy.ts. */
public final class Economy {

    public static final int WEIGHT_SCALE = 1_000_000;

    /** Valve's disclosed (2017, China) weapon-case drop rates per rarity tier. */
    public static final Map<String, Double> VALVE_TIER_ODDS = Map.of(
            "rarity_rare_weapon", 0.7992,
            "rarity_mythical_weapon", 0.1598,
            "rarity_legendary_weapon", 0.032,
            "rarity_ancient_weapon", 0.0064,
            "rare_special", 0.0026);

    /** Approximate share of each exterior when a skin drops (normalised over the wears present in a case). */
    public static final Map<String, Double> WEAR_SHARE = Map.of("FN", 0.08, "MW", 0.22, "FT", 0.42, "WW", 0.11, "BS", 0.17);

    private Economy() {}

    public record Weighted(int weight, long priceCents) {}

    public static double expectedValue(List<Weighted> items) {
        long total = items.stream().mapToLong(Weighted::weight).sum();
        if (total <= 0) return 0;
        double ev = 0;
        for (Weighted w : items) ev += (double) w.weight() / total * w.priceCents();
        return ev;
    }

    public static double rtp(List<Weighted> items, long casePriceCents) {
        return casePriceCents <= 0 ? 0 : expectedValue(items) / casePriceCents;
    }

    public static int priceForTargetRtp(List<Weighted> items, double targetRtp) {
        if (targetRtp <= 0 || targetRtp > 1.5) throw new IllegalArgumentException("targetRtp out of range");
        return (int) Math.max(1, Math.ceil(expectedValue(items) / targetRtp));
    }

    /** Largest-remainder rounding to integer weights summing exactly to `scale`; every item gets >= 1. */
    public static int[] probabilitiesToWeights(double[] probs, int scale) {
        double sum = 0;
        for (double p : probs) sum += p;
        if (sum <= 0) throw new IllegalArgumentException("probabilities must sum to > 0");
        int n = probs.length;
        double[] raw = new double[n];
        int[] w = new int[n];
        long assigned = 0;
        for (int i = 0; i < n; i++) {
            raw[i] = probs[i] / sum * scale;
            w[i] = Math.max(1, (int) Math.floor(raw[i]));
            assigned += w[i];
        }
        long diff = scale - assigned;
        List<Integer> order = new ArrayList<>();
        for (int i = 0; i < n; i++) order.add(i);
        order.sort(Comparator.comparingDouble((Integer i) -> raw[i] - Math.floor(raw[i])).reversed());
        int k = 0;
        while (diff != 0 && k < scale * 2L) {
            int idx = order.get(k % n);
            if (diff > 0) {
                w[idx]++;
                diff--;
            } else if (w[idx] > 1) {
                w[idx]--;
                diff++;
            }
            k++;
        }
        return w;
    }

    /** Custom cases: probability ∝ price^-alpha (cheap items dominate, every item stays reachable). */
    public static int[] inversePriceWeights(long[] prices, double alpha) {
        double[] p = new double[prices.length];
        for (int i = 0; i < prices.length; i++) p[i] = 1.0 / Math.pow(Math.max(prices[i], 1), alpha);
        return probabilitiesToWeights(p, WEIGHT_SCALE);
    }

    public static final double UPGRADE_MIN_CHANCE = 0.01;
    public static final double UPGRADE_MAX_CHANCE = 0.80;

    public static double upgradeChance(long stakeCents, long targetCents, double houseEdge) {
        if (stakeCents <= 0 || targetCents <= 0) return 0;
        return Math.min(UPGRADE_MAX_CHANCE, Math.max(0, (double) stakeCents / targetCents * (1 - houseEdge)));
    }
}
