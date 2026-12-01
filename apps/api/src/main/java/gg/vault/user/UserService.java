package gg.vault.user;

import gg.vault.common.ApiException;
import gg.vault.common.AuthUser;
import gg.vault.common.VaultProperties;
import gg.vault.ledger.LedgerService;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class UserService {

    /** Steam trade offer link: https://steamcommunity.com/tradeoffer/new/?partner=<accountId>&token=<8 chars> */
    static final Pattern TRADE_URL = Pattern.compile("^https://steamcommunity\\.com/tradeoffer/new/\\?partner=(\\d{1,10})&token=([A-Za-z0-9_-]{8})$");
    static final long STEAM_ID64_BASE = 76561197960265728L;
    private static final Set<String> LOCALES = Set.of("en", "ru");

    private final UserRepository users;
    private final SteamProfileClient steamProfiles;
    private final LedgerService ledger;
    private final VaultProperties props;

    public record MeDto(
            UUID id,
            String steamId,
            String nickname,
            String avatarUrl,
            String role,
            long balanceCents,
            String locale,
            String tradeUrl,
            boolean ageConfirmed,
            Instant selfExcludedUntil,
            Long dailyDepositLimitCents,
            Instant createdAt) {}

    public record SettingsUpdate(String locale, String tradeUrl, Boolean confirmAge, Long dailyDepositLimitCents, Integer selfExcludeDays) {}

    /** Creates or refreshes the user after a verified Steam login. */
    @Transactional
    public User upsertFromSteam(String steamId, String ip) {
        User user = users.findBySteamId(steamId).orElseGet(() -> {
            User u = new User();
            u.setSteamId(steamId);
            u.setNickname("Player " + steamId.substring(steamId.length() - 4));
            return u;
        });
        steamProfiles.fetch(steamId).ifPresent(p -> {
            if (p.nickname() != null && !p.nickname().isBlank()) user.setNickname(truncate(p.nickname(), 64));
            user.setAvatarUrl(p.avatarUrl());
        });
        if (props.adminSteamIdSet().contains(steamId)) user.setRole(AuthUser.Role.ADMIN);
        user.setLastLoginAt(Instant.now());
        user.setLastIp(ip);
        User saved = users.saveAndFlush(user);
        ledger.ensureWallet(saved.getId());
        return saved;
    }

    @Transactional
    public User upsertDevUser(String steamId, String nickname, AuthUser.Role role, String ip) {
        User user = users.findBySteamId(steamId).orElseGet(User::new);
        user.setSteamId(steamId);
        user.setNickname(nickname);
        user.setRole(role);
        user.setLastLoginAt(Instant.now());
        user.setLastIp(ip);
        User saved = users.saveAndFlush(user);
        ledger.ensureWallet(saved.getId());
        return saved;
    }

    @Transactional(readOnly = true)
    public User get(UUID id) {
        return users.findById(id).orElseThrow(() -> ApiException.notFound("User"));
    }

    /** Loads the user and rejects banned accounts — call at the start of any money/game operation. */
    @Transactional(readOnly = true)
    public User requireActive(UUID id) {
        User u = get(id);
        if (u.isBanned()) throw new ApiException("BANNED", "Account is banned", HttpStatus.FORBIDDEN);
        return u;
    }

    @Transactional(readOnly = true)
    public MeDto me(UUID id) {
        return toMe(get(id));
    }

    @Transactional
    public MeDto updateSettings(UUID id, SettingsUpdate s) {
        User u = get(id);
        if (s.locale() != null) {
            if (!LOCALES.contains(s.locale())) throw new ApiException("INVALID_LOCALE", "Unsupported locale");
            u.setLocale(s.locale());
        }
        if (s.tradeUrl() != null) {
            u.setTradeUrl(s.tradeUrl().isBlank() ? null : validateTradeUrl(s.tradeUrl().trim(), u.getSteamId()));
        }
        if (Boolean.TRUE.equals(s.confirmAge()) && u.getAgeConfirmedAt() == null) u.setAgeConfirmedAt(Instant.now());
        if (s.dailyDepositLimitCents() != null) {
            long v = s.dailyDepositLimitCents();
            if (v < 0) throw new ApiException("INVALID_LIMIT", "Limit must be >= 0");
            // Raising a limit takes effect only after the current one is removed — keep it simple: allow lowering anytime, 0 = remove.
            u.setDailyDepositLimitCents(v == 0 ? null : v);
        }
        if (s.selfExcludeDays() != null) {
            int days = s.selfExcludeDays();
            if (days < 1 || days > 3650) throw new ApiException("INVALID_EXCLUSION", "Self-exclusion must be 1-3650 days");
            u.setSelfExcludedUntil(Instant.now().plus(days, ChronoUnit.DAYS));
        }
        return toMe(users.save(u));
    }

    /** Validates a trade URL and checks it belongs to the same Steam account. */
    public static String validateTradeUrl(String url, String steamId64) {
        Matcher m = TRADE_URL.matcher(url);
        if (!m.matches()) throw new ApiException("INVALID_TRADE_URL", "Invalid Steam trade URL");
        long accountId = Long.parseLong(m.group(1));
        if (accountId + STEAM_ID64_BASE != Long.parseLong(steamId64)) {
            throw new ApiException("TRADE_URL_MISMATCH", "Trade URL belongs to another Steam account");
        }
        return url;
    }

    public MeDto toMe(User u) {
        return new MeDto(
                u.getId(), u.getSteamId(), u.getNickname(), u.getAvatarUrl(), u.getRole().name().toLowerCase(),
                ledger.balance(u.getId()), u.getLocale(), u.getTradeUrl(), u.getAgeConfirmedAt() != null,
                u.getSelfExcludedUntil(), u.getDailyDepositLimitCents(), u.getCreatedAt());
    }

    private static String truncate(String s, int max) {
        return s.length() <= max ? s : s.substring(0, max);
    }
}
