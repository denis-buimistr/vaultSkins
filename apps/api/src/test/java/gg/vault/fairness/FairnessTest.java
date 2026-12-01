package gg.vault.fairness;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.File;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

class FairnessTest {

    @Test
    void matchesSharedVectorsFromIndependentImplementation() {
        // Generated with node:crypto — proves the browser verifier and this server agree bit-for-bit.
        File file = new File(System.getProperty("vault.vectors", "../../packages/shared/test-vectors/fairness.json"));
        @SuppressWarnings("unchecked")
        Map<String, Object> data = JsonMapper.builder().build().readValue(file, Map.class);
        int[] weights = ((List<?>) data.get("weights")).stream().mapToInt(o -> ((Number) o).intValue()).toArray();
        List<?> vectors = (List<?>) data.get("vectors");
        assertThat(vectors).isNotEmpty();
        for (Object o : vectors) {
            Map<?, ?> v = (Map<?, ?>) o;
            String serverSeed = (String) v.get("serverSeed");
            int nonce = ((Number) v.get("nonce")).intValue();
            double roll = Fairness.computeRoll(serverSeed, (String) v.get("clientSeed"), nonce);
            assertThat(Fairness.hashServerSeed(serverSeed)).isEqualTo(v.get("serverSeedHash"));
            assertThat(roll).isEqualTo(((Number) v.get("roll")).doubleValue());
            assertThat(Fairness.pickWeighted(weights, roll)).isEqualTo(((Number) v.get("index")).intValue());
        }
    }

    @Test
    void pickWeightedUsesCumulativeRanges() {
        int[] w = {10, 20, 70};
        assertThat(Fairness.pickWeighted(w, 0.0)).isZero();
        assertThat(Fairness.pickWeighted(w, 0.0999)).isZero();
        assertThat(Fairness.pickWeighted(w, 0.1)).isEqualTo(1);
        assertThat(Fairness.pickWeighted(w, 0.3)).isEqualTo(2);
        assertThat(Fairness.pickWeighted(w, 0.999999)).isEqualTo(2);
        assertThatThrownBy(() -> Fairness.pickWeighted(w, 1.0)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> Fairness.pickWeighted(new int[] {0, 0}, 0.5)).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void distributionMatchesWeights() {
        int[] weights = {799200, 159800, 32000, 6400, 2600};
        long total = 1_000_000;
        int n = 200_000;
        long[] counts = new long[weights.length];
        for (int i = 0; i < n; i++) counts[Fairness.pickWeighted(weights, Fairness.computeRoll("stats-seed", "client", i))]++;
        double chi2 = 0;
        for (int i = 0; i < weights.length; i++) {
            double expected = (double) weights[i] / total * n;
            chi2 += Math.pow(counts[i] - expected, 2) / expected;
        }
        assertThat(chi2).as("chi-square, df=4, p=0.001 critical 18.47").isLessThan(18.47);
    }

    @Test
    void clientSeedValidation() {
        assertThat(FairnessService.sanitizeClientSeed("  my-seed_1.2 ")).isEqualTo("my-seed_1.2");
        assertThat(FairnessService.sanitizeClientSeed(null)).hasSize(16);
        assertThatThrownBy(() -> FairnessService.sanitizeClientSeed("bad seed!")).hasMessageContaining("Client seed");
    }
}
