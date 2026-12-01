package gg.vault.user;

import gg.vault.common.AuthUser;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "users")
@Getter
@Setter
@NoArgsConstructor
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "steam_id", nullable = false, unique = true)
    private String steamId;

    @Column(nullable = false)
    private String nickname;

    @Column(name = "avatar_url")
    private String avatarUrl;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private AuthUser.Role role = AuthUser.Role.USER;

    @Column(nullable = false)
    private String locale = "en";

    @Column(name = "trade_url")
    private String tradeUrl;

    @Column(name = "age_confirmed_at")
    private Instant ageConfirmedAt;

    @Column(name = "banned_at")
    private Instant bannedAt;

    @Column(name = "ban_reason")
    private String banReason;

    @Column(name = "self_excluded_until")
    private Instant selfExcludedUntil;

    @Column(name = "daily_deposit_limit_cents")
    private Long dailyDepositLimitCents;

    @Column(name = "last_login_at")
    private Instant lastLoginAt;

    @Column(name = "last_ip")
    private String lastIp;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    public boolean isBanned() {
        return bannedAt != null;
    }

    public boolean isSelfExcluded() {
        return selfExcludedUntil != null && selfExcludedUntil.isAfter(Instant.now());
    }

    public AuthUser toAuthUser() {
        return new AuthUser(id, steamId, role);
    }
}
