package gg.vault.ledger;

import java.util.UUID;

/** Ledger account naming. */
public final class Accounts {

    public static final String HOUSE_CASES = "house:cases";
    public static final String HOUSE_UPGRADES = "house:upgrades";
    public static final String HOUSE_BUYBACK = "house:buyback";
    public static final String HOUSE_BONUS = "house:bonus";
    public static final String HOUSE_ADJUSTMENTS = "house:adjustments";

    private Accounts() {}

    public static String userCash(UUID userId) {
        return "user:" + userId + ":cash";
    }

    public static String psp(String provider) {
        return "psp:" + provider;
    }

    public static String marketplace(String provider) {
        return "marketplace:" + provider;
    }
}
