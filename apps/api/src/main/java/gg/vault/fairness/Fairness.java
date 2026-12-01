package gg.vault.fairness;

import gg.vault.common.Crypto;

/**
 * Provably fair core — must stay byte-for-byte compatible with packages/shared/src/fairness.ts
 * (verified by shared test vectors).
 *
 * roll = HMAC_SHA256(key = serverSeed, msg = clientSeed:nonce:cursor) → first 52 bits / 2^52 ∈ [0,1)
 */
public final class Fairness {

    private static final double TWO_POW_52 = Math.pow(2, 52);

    private Fairness() {}

    public static String hashServerSeed(String serverSeed) {
        return Crypto.sha256Hex(serverSeed);
    }

    public static double computeRoll(String serverSeed, String clientSeed, int nonce, int cursor) {
        if (nonce < 0) throw new IllegalArgumentException("nonce must be >= 0");
        String digest = Crypto.hmacSha256Hex(serverSeed, clientSeed + ":" + nonce + ":" + cursor);
        long value = Long.parseLong(digest.substring(0, 13), 16);
        return value / TWO_POW_52;
    }

    public static double computeRoll(String serverSeed, String clientSeed, int nonce) {
        return computeRoll(serverSeed, clientSeed, nonce, 0);
    }

    /** Deterministically maps a roll to an index of integer weights (cumulative ranges). */
    public static int pickWeighted(int[] weights, double roll) {
        if (roll < 0 || roll >= 1) throw new IllegalArgumentException("roll must be in [0,1)");
        long total = 0;
        for (int w : weights) {
            if (w < 0) throw new IllegalArgumentException("weights must be >= 0");
            total += w;
        }
        if (total <= 0) throw new IllegalArgumentException("total weight must be > 0");
        long ticket = (long) Math.floor(roll * total);
        long acc = 0;
        for (int i = 0; i < weights.length; i++) {
            acc += weights[i];
            if (ticket < acc) return i;
        }
        return weights.length - 1;
    }

    /** 1-based ticket shown to the user. */
    public static int rollToTicket(double roll, int totalWeight) {
        return (int) Math.floor(roll * totalWeight) + 1;
    }
}
