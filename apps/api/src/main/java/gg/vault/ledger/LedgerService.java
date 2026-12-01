package gg.vault.ledger;

import gg.vault.common.ApiException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

/**
 * Double-entry ledger. Every transaction's postings must sum to zero.
 * User cash balances are mirrored in `wallets` and updated under a row lock,
 * so concurrent requests can never overdraw an account (also enforced by a CHECK constraint).
 */
@Service
@RequiredArgsConstructor
public class LedgerService {

    private static final Pattern USER_CASH = Pattern.compile("^user:([0-9a-f-]{36}):cash$");

    private final WalletRepository wallets;
    private final LedgerTransactionRepository transactions;
    private final LedgerEntryRepository entries;
    private final JdbcTemplate jdbc;
    private final JsonMapper json;

    public record Posting(String account, long amountCents) {}

    public record PostResult(UUID transactionId, Long userBalanceAfter, boolean duplicate) {}

    public record StatementLine(UUID id, String kind, long amountCents, long balanceAfterCents, Map<String, Object> meta, Instant createdAt) {}

    public record Statement(List<StatementLine> items, String nextCursor) {}

    public static Builder tx(String kind) {
        return new Builder(kind);
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public PostResult post(Builder b) {
        long sum = b.postings.stream().mapToLong(Posting::amountCents).sum();
        if (sum != 0) throw new IllegalStateException("Unbalanced ledger transaction " + b.kind + ": sum=" + sum);
        if (b.postings.isEmpty()) throw new IllegalStateException("Empty ledger transaction");

        if (b.idempotencyKey != null) {
            var existing = transactions.findByIdempotencyKey(b.idempotencyKey);
            if (existing.isPresent()) return new PostResult(existing.get().getId(), null, true);
        }

        LedgerTransaction tx = new LedgerTransaction();
        tx.setKind(b.kind);
        tx.setUserId(b.userId);
        tx.setIdempotencyKey(b.idempotencyKey);
        tx.setMeta(b.meta.isEmpty() ? null : json.writeValueAsString(b.meta));
        transactions.saveAndFlush(tx);

        Long userBalanceAfter = null;
        for (Posting p : b.postings) {
            Long balanceAfter = null;
            Matcher m = USER_CASH.matcher(p.account());
            if (m.matches()) {
                UUID uid = UUID.fromString(m.group(1));
                Wallet w = lockWallet(uid);
                long next = w.getBalanceCents() + p.amountCents();
                if (next < 0) throw ApiException.insufficientFunds();
                w.setBalanceCents(next);
                w.setUpdatedAt(Instant.now());
                balanceAfter = next;
                if (uid.equals(b.userId)) userBalanceAfter = next;
            }
            LedgerEntry e = new LedgerEntry();
            e.setTransactionId(tx.getId());
            e.setAccount(p.account());
            e.setAmountCents(p.amountCents());
            e.setBalanceAfterCents(balanceAfter);
            entries.save(e);
        }
        return new PostResult(tx.getId(), userBalanceAfter, false);
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public Wallet lockWallet(UUID userId) {
        return wallets.findForUpdate(userId).orElseGet(() -> {
            wallets.ensure(userId);
            return wallets.findForUpdate(userId).orElseThrow();
        });
    }

    @Transactional(readOnly = true)
    public long balance(UUID userId) {
        return wallets.findById(userId).map(Wallet::getBalanceCents).orElse(0L);
    }

    @Transactional
    public void ensureWallet(UUID userId) {
        wallets.ensure(userId);
    }

    /** User-facing statement: entries on the user's cash account, newest first, keyset pagination. */
    @Transactional(readOnly = true)
    public Statement statement(UUID userId, Long cursor, int limit) {
        List<Map<String, Object>> rows = jdbc.queryForList("""
                SELECT e.id AS entry_id, t.id AS tx_id, t.kind, t.meta::text AS meta, e.amount_cents, e.balance_after_cents, e.created_at
                FROM ledger_entries e JOIN ledger_transactions t ON t.id = e.transaction_id
                WHERE e.account = ? AND (CAST(? AS BIGINT) IS NULL OR e.id < ?)
                ORDER BY e.id DESC LIMIT ?""",
                Accounts.userCash(userId), cursor, cursor, limit + 1);
        List<StatementLine> items = new ArrayList<>();
        for (int i = 0; i < Math.min(rows.size(), limit); i++) {
            Map<String, Object> r = rows.get(i);
            items.add(new StatementLine(
                    (UUID) r.get("tx_id"),
                    (String) r.get("kind"),
                    ((Number) r.get("amount_cents")).longValue(),
                    r.get("balance_after_cents") == null ? 0 : ((Number) r.get("balance_after_cents")).longValue(),
                    parseMeta((String) r.get("meta")),
                    ((java.sql.Timestamp) r.get("created_at")).toInstant()));
        }
        String next = rows.size() > limit ? String.valueOf(rows.get(limit - 1).get("entry_id")) : null;
        return new Statement(items, next);
    }

    /** Sum of user-account entries of given kinds (e.g. total deposits). */
    @Transactional(readOnly = true)
    public long userTotalByKinds(UUID userId, List<String> kinds) {
        String placeholders = String.join(",", kinds.stream().map(k -> "?").toList());
        List<Object> args = new ArrayList<>();
        args.add(Accounts.userCash(userId));
        args.addAll(kinds);
        Long v = jdbc.queryForObject(
                "SELECT COALESCE(SUM(e.amount_cents),0) FROM ledger_entries e JOIN ledger_transactions t ON t.id = e.transaction_id WHERE e.account = ? AND t.kind IN (" + placeholders + ")",
                Long.class, args.toArray());
        return v == null ? 0 : v;
    }

    /** Totals of all non-user accounts (house, psp, marketplace) for reconciliation. */
    @Transactional(readOnly = true)
    public Map<String, Long> houseAccountTotals() {
        Map<String, Long> out = new LinkedHashMap<>();
        jdbc.query("SELECT account, SUM(amount_cents) AS total FROM ledger_entries WHERE account NOT LIKE 'user:%' GROUP BY account ORDER BY account",
                rs -> {
                    out.put(rs.getString("account"), rs.getLong("total"));
                });
        return out;
    }

    /** Integrity check: wallets must equal the sum of their ledger entries. */
    @Transactional(readOnly = true)
    public List<Map<String, Object>> walletDrift() {
        return jdbc.queryForList("""
                SELECT w.user_id, w.balance_cents AS wallet, COALESCE(SUM(e.amount_cents),0) AS ledger
                FROM wallets w LEFT JOIN ledger_entries e ON e.account = 'user:' || w.user_id || ':cash'
                GROUP BY w.user_id, w.balance_cents
                HAVING w.balance_cents <> COALESCE(SUM(e.amount_cents),0)
                LIMIT 50""");
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> parseMeta(String raw) {
        if (raw == null) return null;
        return json.readValue(raw, Map.class);
    }

    public static final class Builder {
        private final String kind;
        private UUID userId;
        private String idempotencyKey;
        private final Map<String, Object> meta = new LinkedHashMap<>();
        private final List<Posting> postings = new ArrayList<>();

        private Builder(String kind) {
            this.kind = kind;
        }

        public Builder user(UUID userId) {
            this.userId = userId;
            return this;
        }

        public Builder idempotencyKey(String key) {
            this.idempotencyKey = key;
            return this;
        }

        public Builder meta(String key, Object value) {
            if (value != null) meta.put(key, value);
            return this;
        }

        /** Moves money: debit `from`, credit `to`. */
        public Builder transfer(String from, String to, long amountCents) {
            if (amountCents < 0) throw new IllegalArgumentException("amount must be >= 0");
            if (amountCents == 0) return this;
            postings.add(new Posting(from, -amountCents));
            postings.add(new Posting(to, amountCents));
            return this;
        }
    }
}
