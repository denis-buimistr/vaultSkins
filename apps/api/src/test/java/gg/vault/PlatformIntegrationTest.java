package gg.vault;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

/**
 * End-to-end tests over real HTTP against Postgres + Redis in Testcontainers.
 * Covers auth/CSRF, deposits via signed webhooks, case opening, concurrency safety of the wallet,
 * ledger integrity and role-based access.
 */
@Import(TestcontainersConfiguration.class)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "vault.allow-dev-login=true",
        "vault.disable-rate-limit=true",
        "vault.catalog.snapshot-path=../../data/catalog.json",
        "vault.withdrawals.sandbox-step-seconds=1"
})
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class PlatformIntegrationTest {

    @LocalServerPort
    int port;

    @Autowired
    JdbcTemplate jdbc;

    @BeforeAll
    void catalogImported() throws InterruptedException {
        for (int i = 0; i < 60 && count("cases") == 0; i++) Thread.sleep(500);
        assertThat(count("cases")).isGreaterThan(10);
    }

    ApiClient player() {
        ApiClient c = new ApiClient(port);
        assertThat(c.post("/api/auth/dev-login", Map.of("role", "user")).status()).isEqualTo(200);
        assertThat(c.patch("/api/me/settings", Map.of("confirmAge", true)).status()).isEqualTo(200);
        return c;
    }

    long deposit(ApiClient c, long cents) {
        var d = c.post("/api/payments/deposits", Map.of("amountCents", cents, "method", "card"));
        assertThat(d.status()).isEqualTo(200);
        var done = c.post("/api/payments/sandbox/" + d.get("id") + "/complete", Map.of("success", true));
        assertThat(done.<String>get("status")).isEqualTo("succeeded");
        return ((Number) c.get("/api/wallet").get("balanceCents")).longValue();
    }

    @Test
    void stateChangingRequestsRequireCsrf() {
        ApiClient c = new ApiClient(port);
        c.get("/api/auth/session");
        assertThat(c.postWithoutCsrf("/api/auth/dev-login", Map.of()).status()).isEqualTo(403);
        assertThat(c.get("/api/me").status()).isEqualTo(401);
    }

    @Test
    void depositOpenAndSellKeepLedgerBalanced() {
        ApiClient c = player();
        long before = ((Number) c.get("/api/wallet").get("balanceCents")).longValue();
        long after = deposit(c, 5_000);
        assertThat(after - before).isEqualTo(5_000);

        int price = ((Number) c.get("/api/cases/starter").get("priceCents")).intValue();
        var open = c.post("/api/games/cases/starter/open", Map.of("count", 3));
        assertThat(open.status()).isEqualTo(200);
        assertThat(((List<?>) open.get("results"))).hasSize(3);
        assertThat(((Number) open.get("balanceCents")).longValue()).isEqualTo(after - 3L * price);

        var sold = c.post("/api/inventory/sell", Map.of("all", true));
        assertThat(sold.status()).isEqualTo(200);
        assertLedgerConsistent();
    }

    @Test
    void concurrentOpeningsNeverOverdraw() throws Exception {
        ApiClient c = player();
        int price = ((Number) c.get("/api/cases/pocket-change").get("priceCents")).intValue();
        long balance = ((Number) c.get("/api/wallet").get("balanceCents")).longValue();
        // top up so that exactly 7 openings are affordable
        long target = 7L * price;
        if (balance < target) balance = deposit(c, Math.max(100, target - balance));
        long affordable = balance / price;

        ExecutorService pool = Executors.newFixedThreadPool(16);
        List<Callable<Integer>> tasks = new ArrayList<>();
        int attempts = (int) affordable + 10;
        for (int i = 0; i < attempts; i++) tasks.add(() -> c.post("/api/games/cases/pocket-change/open", Map.of("count", 1)).status());
        List<Future<Integer>> results = pool.invokeAll(tasks);
        pool.shutdown();
        long ok = 0;
        for (Future<Integer> f : results) if (f.get() == 200) ok++;

        assertThat(ok).isLessThanOrEqualTo(affordable);
        long finalBalance = ((Number) c.get("/api/wallet").get("balanceCents")).longValue();
        assertThat(finalBalance).isEqualTo(balance - ok * price).isGreaterThanOrEqualTo(0);
        assertLedgerConsistent();
    }

    @Test
    void webhookWithBadSignatureIsRejected() {
        ApiClient c = new ApiClient(port);
        var res = c.raw("/api/payments/webhooks/sandbox", "{\"externalId\":\"x\",\"status\":\"succeeded\",\"amountCents\":100}", Map.of("x-sandbox-signature", "deadbeef"));
        assertThat(res.status()).isEqualTo(401);
    }

    @Test
    void adminApiRequiresStaffRole() {
        ApiClient user = player();
        assertThat(user.get("/api/admin/dashboard").status()).isEqualTo(403);
        ApiClient admin = new ApiClient(port);
        admin.post("/api/auth/dev-login", Map.of("role", "admin"));
        var dash = admin.get("/api/admin/dashboard");
        assertThat(dash.status()).isEqualTo(200);
        assertThat(dash.body()).containsKeys("today", "week", "month", "dailyGgr");
    }

    @Test
    void openingIsVerifiableAfterSeedRotation() {
        ApiClient c = player();
        deposit(c, 1_000);
        var open = c.post("/api/games/cases/pocket-change/open", Map.of("count", 1));
        Map<?, ?> result = (Map<?, ?>) ((List<?>) open.get("results")).getFirst();
        var rotated = c.post("/api/fairness/rotate", Map.of("clientSeed", "it-test"));
        Map<?, ?> previous = (Map<?, ?>) rotated.get("previous");
        var verify = c.get("/api/fairness/verify?serverSeed=" + previous.get("serverSeed") + "&serverSeedHash=" + previous.get("serverSeedHash")
                + "&clientSeed=" + previous.get("clientSeed") + "&nonce=" + result.get("nonce") + "&caseVersionId=" + open.get("caseVersionId"));
        assertThat(verify.<Boolean>get("seedMatchesHash")).isTrue();
        assertThat(((Map<?, ?>) verify.get("item")).get("id")).isEqualTo(((Map<?, ?>) result.get("item")).get("id"));
    }

    void assertLedgerConsistent() {
        assertThat(jdbc.queryForObject("SELECT COALESCE(SUM(amount_cents),0) FROM ledger_entries", Long.class)).isZero();
        assertThat(jdbc.queryForList("""
                SELECT w.user_id FROM wallets w LEFT JOIN ledger_entries e ON e.account = 'user:' || w.user_id || ':cash'
                GROUP BY w.user_id, w.balance_cents HAVING w.balance_cents <> COALESCE(SUM(e.amount_cents),0)""")).isEmpty();
    }

    long count(String table) {
        Long v = jdbc.queryForObject("SELECT count(*) FROM " + table, Long.class);
        return v == null ? 0 : v;
    }
}
