package gg.vault.payment;

import gg.vault.common.ApiException;
import gg.vault.common.VaultProperties;
import gg.vault.ledger.Accounts;
import gg.vault.ledger.LedgerService;
import gg.vault.user.User;
import gg.vault.user.UserService;
import io.micrometer.core.instrument.MeterRegistry;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Limit;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@Service
@RequiredArgsConstructor
public class PaymentService {

    private final DepositRepository deposits;
    private final PromoCodeRepository promos;
    private final LedgerService ledger;
    private final UserService users;
    private final VaultProperties props;
    private final List<PaymentProvider> providerBeans;
    private final MeterRegistry metrics;

    public record DepositDto(UUID id, String provider, String method, int amountCents, int bonusCents, String status, String checkoutUrl, Instant createdAt, Instant completedAt) {}

    public record CreateDeposit(long amountCents, String method, String promoCode) {}

    public record PaymentMethod(String id, String provider, long minCents, long maxCents) {}

    public record PromoDto(UUID id, String code, String kind, int percent, int amountCents, Integer maxUses, int uses, Instant expiresAt, boolean active) {}

    public record NewPromo(String code, String kind, int percent, int amountCents, Integer maxUses, Instant expiresAt) {}

    private Map<String, PaymentProvider> providers() {
        return providerBeans.stream().collect(Collectors.toMap(PaymentProvider::id, Function.identity()));
    }

    private PaymentProvider active() {
        PaymentProvider p = providers().get(props.payments().provider());
        if (p == null) throw new IllegalStateException("Payment provider not configured: " + props.payments().provider());
        return p;
    }

    public boolean isSandbox() {
        return SandboxPaymentProvider.ID.equals(props.payments().provider());
    }

    public List<PaymentMethod> methods() {
        String p = props.payments().provider();
        return List.of(
                new PaymentMethod("card", p, props.payments().minDepositCents(), props.payments().maxDepositCents()),
                new PaymentMethod("crypto", p, props.payments().minDepositCents(), props.payments().maxDepositCents()));
    }

    @Transactional
    public DepositDto create(UUID userId, CreateDeposit req) {
        User u = users.requireActive(userId);
        if (u.getAgeConfirmedAt() == null) throw new ApiException("AGE_NOT_CONFIRMED", "Confirm you are 18+", HttpStatus.FORBIDDEN);
        if (u.isSelfExcluded()) throw new ApiException("SELF_EXCLUDED", "Self-exclusion is active", HttpStatus.FORBIDDEN);
        long amount = req.amountCents();
        if (amount < props.payments().minDepositCents() || amount > props.payments().maxDepositCents()) {
            throw new ApiException("INVALID_AMOUNT", "Amount out of range", HttpStatus.BAD_REQUEST,
                    Map.of("minCents", props.payments().minDepositCents(), "maxCents", props.payments().maxDepositCents()));
        }
        String method = req.method() == null ? "card" : req.method();
        if (methods().stream().noneMatch(m -> m.id().equals(method))) throw new ApiException("INVALID_METHOD", "Unsupported payment method");
        if (u.getDailyDepositLimitCents() != null) {
            long last24h = deposits.sumSucceededSince(userId, Instant.now().minus(Duration.ofHours(24)));
            if (last24h + amount > u.getDailyDepositLimitCents()) {
                throw new ApiException("DEPOSIT_LIMIT", "Daily deposit limit reached", HttpStatus.FORBIDDEN, Map.of("remainingCents", Math.max(0, u.getDailyDepositLimitCents() - last24h)));
            }
        }

        PromoCode promo = null;
        int bonus = 0;
        if (req.promoCode() != null && !req.promoCode().isBlank()) {
            promo = promos.findByCodeIgnoreCase(req.promoCode().trim()).orElseThrow(() -> new ApiException("PROMO_INVALID", "Promo code not found"));
            if (promo.getKind() != PromoCode.Kind.DEPOSIT_BONUS || !promo.isUsable()) throw new ApiException("PROMO_INVALID", "Promo code is not valid for deposits");
            if (promos.redeemedBy(promo.getId(), userId)) throw new ApiException("PROMO_USED", "You already used this promo code");
            bonus = (int) Math.min(amount * promo.getPercent() / 100, 100_00L * 10); // cap bonus at $1000
        }

        PaymentProvider provider = active();
        Deposit d = new Deposit();
        d.setUserId(userId);
        d.setProvider(provider.id());
        d.setMethod(method);
        d.setAmountCents((int) amount);
        d.setBonusCents(bonus);
        d.setPromoId(promo == null ? null : promo.getId());
        deposits.saveAndFlush(d);
        PaymentProvider.Checkout checkout = provider.createCheckout(d, props.webUrl() + "/profile?tab=transactions");
        d.setExternalId(checkout.externalId());
        d.setCheckoutUrl(checkout.checkoutUrl());
        return toDto(deposits.save(d));
    }

    /** Idempotent webhook processing. The deposit row lock serialises duplicate deliveries. */
    @Transactional
    public DepositDto handleWebhook(String providerId, Map<String, String> headers, String rawBody) {
        PaymentProvider provider = providers().get(providerId);
        if (provider == null) throw ApiException.notFound("Provider");
        PaymentProvider.WebhookEvent ev = provider.parseWebhook(headers, rawBody);
        Deposit d = deposits.lockByExternal(providerId, ev.externalId()).orElseThrow(() -> ApiException.notFound("Deposit"));
        if (d.getStatus() != Deposit.Status.PENDING) return toDto(d); // already processed

        if (ev.outcome() == PaymentProvider.Outcome.SUCCEEDED) {
            if (ev.amountCents() != d.getAmountCents()) {
                log.error("Deposit {} amount mismatch: expected {}, webhook {}", d.getId(), d.getAmountCents(), ev.amountCents());
                throw new ApiException("AMOUNT_MISMATCH", "Amount mismatch", HttpStatus.CONFLICT);
            }
            var tx = LedgerService.tx("deposit").user(d.getUserId()).idempotencyKey("deposit:" + d.getId())
                    .meta("depositId", d.getId().toString()).meta("provider", providerId).meta("eventId", ev.eventId())
                    .transfer(Accounts.psp(providerId), Accounts.userCash(d.getUserId()), d.getAmountCents());
            if (d.getBonusCents() > 0) tx.transfer(Accounts.HOUSE_BONUS, Accounts.userCash(d.getUserId()), d.getBonusCents()).meta("bonusCents", d.getBonusCents());
            ledger.post(tx);
            if (d.getPromoId() != null) {
                PromoCode p = promos.lock(d.getPromoId()).orElseThrow();
                if (!promos.redeemedBy(p.getId(), d.getUserId())) {
                    promos.insertRedemption(p.getId(), d.getUserId());
                    p.setUses(p.getUses() + 1);
                }
            }
            d.setStatus(Deposit.Status.SUCCEEDED);
            metrics.counter("vault.deposits", "provider", providerId).increment();
            metrics.counter("vault.deposits.cents", "provider", providerId).increment(d.getAmountCents());
        } else {
            d.setStatus(Deposit.Status.FAILED);
        }
        d.setCompletedAt(Instant.now());
        return toDto(deposits.save(d));
    }

    /** Sandbox checkout: the user's "pay"/"decline" click produces a signed webhook processed by the normal path. */
    @Transactional
    public DepositDto completeSandbox(UUID userId, UUID depositId, boolean success) {
        if (!isSandbox()) throw ApiException.notFound("Endpoint");
        Deposit d = deposits.findById(depositId).filter(x -> x.getUserId().equals(userId)).orElseThrow(() -> ApiException.notFound("Deposit"));
        SandboxPaymentProvider sandbox = (SandboxPaymentProvider) providers().get(SandboxPaymentProvider.ID);
        var signed = sandbox.simulate(d, success);
        return handleWebhook(SandboxPaymentProvider.ID, Map.of(SandboxPaymentProvider.SIGNATURE_HEADER, signed.signature()), signed.body());
    }

    @Transactional(readOnly = true)
    public DepositDto get(UUID userId, UUID depositId) {
        return deposits.findById(depositId).filter(x -> x.getUserId().equals(userId)).map(this::toDto).orElseThrow(() -> ApiException.notFound("Deposit"));
    }

    @Transactional(readOnly = true)
    public List<DepositDto> list(UUID userId) {
        return deposits.findByUserIdOrderByCreatedAtDesc(userId, Limit.of(50)).stream().map(this::toDto).toList();
    }

    @Transactional
    public long redeemBalancePromo(UUID userId, String code) {
        users.requireActive(userId);
        PromoCode p = promos.findByCodeIgnoreCase(code.trim()).flatMap(x -> promos.lock(x.getId())).orElseThrow(() -> new ApiException("PROMO_INVALID", "Promo code not found"));
        if (p.getKind() != PromoCode.Kind.BALANCE || !p.isUsable()) throw new ApiException("PROMO_INVALID", "Promo code is not valid");
        if (promos.redeemedBy(p.getId(), userId)) throw new ApiException("PROMO_USED", "You already used this promo code");
        promos.insertRedemption(p.getId(), userId);
        p.setUses(p.getUses() + 1);
        var res = ledger.post(LedgerService.tx("promo").user(userId).idempotencyKey("promo:" + p.getId() + ":" + userId).meta("code", p.getCode())
                .transfer(Accounts.HOUSE_BONUS, Accounts.userCash(userId), p.getAmountCents()));
        return res.userBalanceAfter();
    }

    // ───────────── admin ─────────────

    @Transactional(readOnly = true)
    public List<DepositDto> adminList(Deposit.Status status) {
        var rows = status == null ? deposits.findAllByOrderByCreatedAtDesc(Limit.of(200)) : deposits.findByStatusOrderByCreatedAtDesc(status, Limit.of(200));
        return rows.stream().map(this::toDto).toList();
    }

    @Transactional(readOnly = true)
    public List<PromoDto> promoList() {
        return promos.findAllByOrderByCreatedAtDesc().stream().map(PaymentService::toDto).toList();
    }

    @Transactional
    public PromoDto createPromo(NewPromo n) {
        if (n.code() == null || !n.code().matches("[A-Za-z0-9_-]{3,32}")) throw new ApiException("INVALID_CODE", "Code must be 3-32 chars");
        if (promos.findByCodeIgnoreCase(n.code()).isPresent()) throw new ApiException("CODE_TAKEN", "Code already exists", HttpStatus.CONFLICT);
        PromoCode.Kind kind = PromoCode.Kind.valueOf(n.kind().toUpperCase());
        if (kind == PromoCode.Kind.DEPOSIT_BONUS && (n.percent() < 1 || n.percent() > 100)) throw new ApiException("INVALID_PROMO", "Percent must be 1-100");
        if (kind == PromoCode.Kind.BALANCE && (n.amountCents() < 1 || n.amountCents() > 100_00)) throw new ApiException("INVALID_PROMO", "Amount must be $0.01-$100");
        PromoCode p = new PromoCode();
        p.setCode(n.code().toUpperCase());
        p.setKind(kind);
        p.setPercent(kind == PromoCode.Kind.DEPOSIT_BONUS ? n.percent() : 0);
        p.setAmountCents(kind == PromoCode.Kind.BALANCE ? n.amountCents() : 0);
        p.setMaxUses(n.maxUses());
        p.setExpiresAt(n.expiresAt());
        return toDto(promos.save(p));
    }

    @Transactional
    public PromoDto setPromoActive(UUID id, boolean active) {
        PromoCode p = promos.findById(id).orElseThrow(() -> ApiException.notFound("Promo"));
        p.setActive(active);
        return toDto(p);
    }

    @Transactional
    public void ensureDefaultPromos() {
        if (promos.findByCodeIgnoreCase("WELCOME10").isEmpty()) createPromo(new NewPromo("WELCOME10", "deposit_bonus", 10, 0, null, null));
    }

    DepositDto toDto(Deposit d) {
        return new DepositDto(d.getId(), d.getProvider(), d.getMethod(), d.getAmountCents(), d.getBonusCents(), d.getStatus().name().toLowerCase(),
                d.getStatus() == Deposit.Status.PENDING ? d.getCheckoutUrl() : null, d.getCreatedAt(), d.getCompletedAt());
    }

    static PromoDto toDto(PromoCode p) {
        return new PromoDto(p.getId(), p.getCode(), p.getKind().name().toLowerCase(), p.getPercent(), p.getAmountCents(), p.getMaxUses(), p.getUses(), p.getExpiresAt(), p.isActive());
    }
}
