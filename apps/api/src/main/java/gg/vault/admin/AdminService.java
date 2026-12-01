package gg.vault.admin;

import gg.vault.audit.AuditService;
import gg.vault.common.ApiException;
import gg.vault.common.AuthUser;
import gg.vault.ledger.Accounts;
import gg.vault.ledger.LedgerService;
import gg.vault.user.User;
import gg.vault.user.UserRepository;
import gg.vault.user.UserService;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.session.FindByIndexNameSessionRepository;
import org.springframework.session.Session;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AdminService {

    private final JdbcTemplate jdbc;
    private final UserRepository users;
    private final UserService userService;
    private final LedgerService ledger;
    private final AuditService audit;
    private final FindByIndexNameSessionRepository<? extends Session> sessions;

    public record UserRow(UUID id, String steamId, String nickname, String avatarUrl, String role, long balanceCents, boolean banned, Instant createdAt, Instant lastLoginAt) {}

    public record UserPage(List<UserRow> items, long total, int page) {}

    /** Key business metrics. GGR = stakes − value of items paid out. */
    @Transactional(readOnly = true)
    public Map<String, Object> dashboard() {
        Map<String, Object> out = new LinkedHashMap<>();
        for (var period : List.of(new Object[] {"today", "1 day"}, new Object[] {"week", "7 days"}, new Object[] {"month", "30 days"})) {
            String interval = (String) period[1];
            Map<String, Object> m = jdbc.queryForMap("""
                    SELECT
                      (SELECT COALESCE(SUM(price_cents),0) FROM openings WHERE created_at > now() - CAST(? AS interval)) AS case_stakes,
                      (SELECT COALESCE(SUM(item_price_cents),0) FROM openings WHERE created_at > now() - CAST(? AS interval)) AS case_payouts,
                      (SELECT COUNT(*) FROM openings WHERE created_at > now() - CAST(? AS interval)) AS openings,
                      (SELECT COALESCE(SUM(stake_cents),0) FROM upgrades WHERE created_at > now() - CAST(? AS interval)) AS upgrade_stakes,
                      (SELECT COALESCE(SUM(CASE WHEN win THEN target_price_cents ELSE 0 END),0) FROM upgrades WHERE created_at > now() - CAST(? AS interval)) AS upgrade_payouts,
                      (SELECT COALESCE(SUM(amount_cents),0) FROM deposits WHERE status='SUCCEEDED' AND completed_at > now() - CAST(? AS interval)) AS deposits,
                      (SELECT COALESCE(SUM(price_cents),0) FROM withdrawals WHERE status IN ('PURCHASING','SENT','PROTECTION_WINDOW','SETTLED') AND created_at > now() - CAST(? AS interval)) AS withdrawals,
                      (SELECT COUNT(*) FROM users WHERE created_at > now() - CAST(? AS interval)) AS new_users,
                      (SELECT COUNT(DISTINCT user_id) FROM openings WHERE created_at > now() - CAST(? AS interval)) AS active_players
                    """, interval, interval, interval, interval, interval, interval, interval, interval, interval);
            long ggr = num(m, "case_stakes") - num(m, "case_payouts") + num(m, "upgrade_stakes") - num(m, "upgrade_payouts");
            m.put("ggr", ggr);
            out.put((String) period[0], m);
        }
        out.put("pendingReview", jdbc.queryForObject("SELECT COUNT(*) FROM withdrawals WHERE status = 'MANUAL_REVIEW'", Long.class));
        out.put("totalUserBalances", jdbc.queryForObject("SELECT COALESCE(SUM(balance_cents),0) FROM wallets", Long.class));
        out.put("topCases", jdbc.queryForList("""
                SELECT c.slug, c.name, COUNT(*) AS openings, SUM(o.price_cents) - SUM(o.item_price_cents) AS ggr
                FROM openings o JOIN cases c ON c.id = o.case_id
                WHERE o.created_at > now() - interval '7 days'
                GROUP BY c.slug, c.name ORDER BY openings DESC LIMIT 10"""));
        out.put("dailyGgr", jdbc.queryForList("""
                SELECT to_char(d, 'YYYY-MM-DD') AS day,
                  COALESCE((SELECT SUM(price_cents - item_price_cents) FROM openings WHERE created_at >= d AND created_at < d + interval '1 day'),0) AS ggr,
                  COALESCE((SELECT SUM(amount_cents) FROM deposits WHERE status='SUCCEEDED' AND completed_at >= d AND completed_at < d + interval '1 day'),0) AS deposits
                FROM generate_series(date_trunc('day', now()) - interval '13 days', date_trunc('day', now()), interval '1 day') d
                ORDER BY d"""));
        return out;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> finance() {
        return Map.of("accounts", ledger.houseAccountTotals(), "walletDrift", ledger.walletDrift(),
                "totalUserBalances", jdbc.queryForObject("SELECT COALESCE(SUM(balance_cents),0) FROM wallets", Long.class));
    }

    @Transactional(readOnly = true)
    public UserPage users(String q, int page) {
        var p = users.search(q == null || q.isBlank() ? null : q.trim(), PageRequest.of(Math.max(0, page), 50));
        return new UserPage(p.getContent().stream().map(this::row).toList(), p.getTotalElements(), page);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> user(UUID id) {
        User u = userService.get(id);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("user", row(u));
        out.put("tradeUrl", u.getTradeUrl());
        out.put("banReason", u.getBanReason());
        out.put("lastIp", u.getLastIp());
        out.put("selfExcludedUntil", u.getSelfExcludedUntil());
        out.put("stats", jdbc.queryForMap("""
                SELECT
                  (SELECT COUNT(*) FROM openings WHERE user_id = ?) AS openings,
                  (SELECT COALESCE(SUM(price_cents),0) FROM openings WHERE user_id = ?) AS wagered,
                  (SELECT COALESCE(SUM(item_price_cents),0) FROM openings WHERE user_id = ?) AS won,
                  (SELECT COALESCE(SUM(amount_cents),0) FROM deposits WHERE user_id = ? AND status = 'SUCCEEDED') AS deposited,
                  (SELECT COALESCE(SUM(price_cents),0) FROM withdrawals WHERE user_id = ? AND status IN ('PURCHASING','SENT','PROTECTION_WINDOW','SETTLED')) AS withdrawn
                """, id, id, id, id, id));
        out.put("transactions", ledger.statement(id, null, 30).items());
        return out;
    }

    @Transactional
    public UserRow ban(UUID id, String reason, AuthUser actor, String ip) {
        User u = userService.get(id);
        if (u.getRole() == AuthUser.Role.ADMIN) throw new ApiException("FORBIDDEN", "Admins cannot be banned");
        u.setBannedAt(Instant.now());
        u.setBanReason(reason == null || reason.isBlank() ? "Terms violation" : reason);
        users.save(u);
        revokeSessions(id);
        audit.log(actor.id(), "user.ban", "user", id.toString(), Map.of("reason", u.getBanReason()), ip);
        return row(u);
    }

    @Transactional
    public UserRow unban(UUID id, AuthUser actor, String ip) {
        User u = userService.get(id);
        u.setBannedAt(null);
        u.setBanReason(null);
        users.save(u);
        audit.log(actor.id(), "user.unban", "user", id.toString(), Map.of(), ip);
        return row(u);
    }

    @Transactional
    public UserRow adjustBalance(UUID id, long amountCents, String reason, AuthUser actor, String ip) {
        if (amountCents == 0) throw new ApiException("INVALID_AMOUNT", "Amount must not be zero");
        if (reason == null || reason.isBlank()) throw new ApiException("REASON_REQUIRED", "Reason is required");
        if (Math.abs(amountCents) > 1_000_000) throw new ApiException("INVALID_AMOUNT", "Adjustment too large");
        userService.get(id);
        var tx = LedgerService.tx("admin_adjust").user(id).meta("reason", reason).meta("actor", actor.id().toString());
        if (amountCents > 0) tx.transfer(Accounts.HOUSE_ADJUSTMENTS, Accounts.userCash(id), amountCents);
        else tx.transfer(Accounts.userCash(id), Accounts.HOUSE_ADJUSTMENTS, -amountCents);
        ledger.post(tx);
        audit.log(actor.id(), "user.balance_adjust", "user", id.toString(), Map.of("amountCents", amountCents, "reason", reason), ip);
        return row(userService.get(id));
    }

    @Transactional
    public UserRow setRole(UUID id, String role, AuthUser actor, String ip) {
        User u = userService.get(id);
        if (u.getId().equals(actor.id())) throw new ApiException("FORBIDDEN", "You cannot change your own role");
        u.setRole(AuthUser.Role.valueOf(role.toUpperCase()));
        users.save(u);
        revokeSessions(id); // role is embedded in the session principal
        audit.log(actor.id(), "user.role", "user", id.toString(), Map.of("role", u.getRole().name()), ip);
        return row(u);
    }

    private void revokeSessions(UUID userId) {
        sessions.findByPrincipalName(userId.toString()).keySet().forEach(sessions::deleteById);
    }

    private UserRow row(User u) {
        return new UserRow(u.getId(), u.getSteamId(), u.getNickname(), u.getAvatarUrl(), u.getRole().name().toLowerCase(), ledger.balance(u.getId()),
                u.isBanned(), u.getCreatedAt(), u.getLastLoginAt());
    }

    private static long num(Map<String, Object> m, String k) {
        Object v = m.get(k);
        return v == null ? 0 : ((Number) v).longValue();
    }
}
