package gg.vault.catalog;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import org.junit.jupiter.api.Test;

class EconomyTest {

    @Test
    void expectedValueAndRtp() {
        var items = List.of(new Economy.Weighted(90, 100), new Economy.Weighted(10, 1000));
        assertThat(Economy.expectedValue(items)).isCloseTo(190, within(1e-9));
        assertThat(Economy.rtp(items, 200)).isCloseTo(0.95, within(1e-9));
    }

    @Test
    void weightsSumExactlyAndKeepEveryItem() {
        int[] w = Economy.probabilitiesToWeights(new double[] {0.7992, 0.1598, 0.032, 0.0064, 0.0026, 1e-9}, Economy.WEIGHT_SCALE);
        assertThat(Arrays.stream(w).sum()).isEqualTo(Economy.WEIGHT_SCALE);
        assertThat(Arrays.stream(w).min().orElseThrow()).isGreaterThanOrEqualTo(1);
    }

    @Test
    void priceHitsTargetRtp() {
        long[] prices = {50, 120, 400, 2500, 15000};
        int[] weights = Economy.inversePriceWeights(prices, 1.1);
        List<Economy.Weighted> items = new ArrayList<>();
        for (int i = 0; i < prices.length; i++) items.add(new Economy.Weighted(weights[i], prices[i]));
        int price = Economy.priceForTargetRtp(items, 0.9);
        assertThat(Economy.rtp(items, price)).isLessThanOrEqualTo(0.9).isGreaterThan(0.85);
    }

    @Test
    void upgradeChanceIsClampedAndAppliesEdge() {
        assertThat(Economy.upgradeChance(100, 200, 0.1)).isCloseTo(0.45, within(1e-9));
        assertThat(Economy.upgradeChance(1000, 100, 0.1)).isEqualTo(Economy.UPGRADE_MAX_CHANCE);
        assertThat(Economy.upgradeChance(0, 100, 0.1)).isZero();
    }

    @Test
    void officialWeightsFollowValveTiers() {
        List<Item> list = new ArrayList<>();
        List<String> tiers = new ArrayList<>();
        String[][] spec = {{"A", "FT", "rarity_rare_weapon"}, {"A", "FN", "rarity_rare_weapon"}, {"B", "FT", "rarity_mythical_weapon"},
                {"C", "FT", "rarity_legendary_weapon"}, {"D", "FT", "rarity_ancient_weapon"}, {"K", null, "rare_special"}};
        for (String[] s : spec) {
            Item i = new Item();
            i.setName(s[0]);
            i.setWear(s[1]);
            i.setPriceCents(100);
            list.add(i);
            tiers.add(s[2]);
        }
        int[] w = CatalogImporter.officialWeights(list, tiers);
        double total = Arrays.stream(w).sum();
        assertThat((w[0] + w[1]) / total).isCloseTo(0.7992, within(1e-4));
        assertThat(w[5] / total).isCloseTo(0.0026, within(1e-4));
        assertThat(w[0]).isGreaterThan(w[1]); // Field-Tested drops more often than Factory New
    }
}
