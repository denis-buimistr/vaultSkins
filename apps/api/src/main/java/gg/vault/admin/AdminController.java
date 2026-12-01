package gg.vault.admin;

import gg.vault.audit.AuditService;
import gg.vault.catalog.CatalogDtos.CaseDetailDto;
import gg.vault.catalog.CatalogDtos.CaseSummaryDto;
import gg.vault.catalog.CatalogDtos.CaseVersionDto;
import gg.vault.catalog.CatalogService;
import gg.vault.catalog.PriceSyncJob;
import gg.vault.common.AuthUser;
import gg.vault.common.WebConfig;
import gg.vault.payment.Deposit;
import gg.vault.payment.PaymentService;
import gg.vault.withdrawal.Withdrawal;
import gg.vault.withdrawal.WithdrawalService;
import jakarta.servlet.http.HttpServletRequest;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Back-office API. /api/admin/** requires ADMIN or SUPPORT (SecurityConfig);
 * money-moving and catalog-changing actions additionally require ADMIN. Every write is audited.
 */
@RestController
@RequestMapping("/admin")
@RequiredArgsConstructor
public class AdminController {

    private final AdminService admin;
    private final CatalogService catalog;
    private final PaymentService payments;
    private final WithdrawalService withdrawals;
    private final AuditService audit;
    private final PriceSyncJob priceSync;

    public record ReasonRequest(String reason) {}

    public record BalanceRequest(long amountCents, String reason) {}

    public record RoleRequest(String role) {}

    public record ActiveRequest(boolean active) {}

    public record CreateCaseRequest(CatalogService.CaseMeta meta, CatalogService.NewVersion version) {}

    // ───────── overview ─────────

    @GetMapping("/dashboard")
    public Map<String, Object> dashboard() {
        return admin.dashboard();
    }

    @GetMapping("/finance")
    @PreAuthorize("hasRole('ADMIN')")
    public Map<String, Object> finance() {
        return admin.finance();
    }

    // ───────── users ─────────

    @GetMapping("/users")
    public AdminService.UserPage users(@RequestParam(required = false) String q, @RequestParam(defaultValue = "0") int page) {
        return admin.users(q, page);
    }

    @GetMapping("/users/{id}")
    public Map<String, Object> user(@PathVariable UUID id) {
        return admin.user(id);
    }

    @PostMapping("/users/{id}/ban")
    public AdminService.UserRow ban(AuthUser actor, @PathVariable UUID id, @RequestBody ReasonRequest body, HttpServletRequest req) {
        return admin.ban(id, body.reason(), actor, WebConfig.clientIp(req));
    }

    @PostMapping("/users/{id}/unban")
    public AdminService.UserRow unban(AuthUser actor, @PathVariable UUID id, HttpServletRequest req) {
        return admin.unban(id, actor, WebConfig.clientIp(req));
    }

    @PostMapping("/users/{id}/balance")
    @PreAuthorize("hasRole('ADMIN')")
    public AdminService.UserRow balance(AuthUser actor, @PathVariable UUID id, @RequestBody BalanceRequest body, HttpServletRequest req) {
        return admin.adjustBalance(id, body.amountCents(), body.reason(), actor, WebConfig.clientIp(req));
    }

    @PostMapping("/users/{id}/role")
    @PreAuthorize("hasRole('ADMIN')")
    public AdminService.UserRow role(AuthUser actor, @PathVariable UUID id, @RequestBody RoleRequest body, HttpServletRequest req) {
        return admin.setRole(id, body.role(), actor, WebConfig.clientIp(req));
    }

    // ───────── cases ─────────

    @GetMapping("/cases")
    public List<CaseSummaryDto> cases() {
        return catalog.allCases();
    }

    @GetMapping("/cases/{id}")
    public Map<String, Object> caseDetail(@PathVariable UUID id) {
        CaseDetailDto detail = catalog.caseDetailById(id);
        List<CaseVersionDto> versions = catalog.versions(id);
        return Map.of("case", detail, "versions", versions);
    }

    @PostMapping("/cases/preview")
    public Map<String, Object> preview(@RequestBody CatalogService.NewVersion body) {
        return catalog.preview(body);
    }

    @PostMapping("/cases")
    @PreAuthorize("hasRole('ADMIN')")
    public CaseDetailDto create(AuthUser actor, @RequestBody CreateCaseRequest body, HttpServletRequest req) {
        CaseDetailDto created = catalog.createCase(body.meta(), body.version(), actor.id());
        audit.log(actor.id(), "case.create", "case", created.id().toString(), Map.of("slug", created.slug(), "priceCents", created.priceCents()), WebConfig.clientIp(req));
        return created;
    }

    @PatchMapping("/cases/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public CaseDetailDto updateMeta(AuthUser actor, @PathVariable UUID id, @RequestBody CatalogService.CaseMeta body, HttpServletRequest req) {
        CaseDetailDto updated = catalog.updateMeta(id, body);
        audit.log(actor.id(), "case.update", "case", id.toString(), Map.of("slug", updated.slug()), WebConfig.clientIp(req));
        return updated;
    }

    @PostMapping("/cases/{id}/versions")
    @PreAuthorize("hasRole('ADMIN')")
    public CaseDetailDto publishVersion(AuthUser actor, @PathVariable UUID id, @RequestBody CatalogService.NewVersion body, HttpServletRequest req) {
        var v = catalog.publishVersion(id, body, actor.id());
        audit.log(actor.id(), "case.version", "case", id.toString(),
                Map.of("version", v.getVersion(), "priceCents", v.getPriceCents(), "rtp", v.getRtpAtPublish()), WebConfig.clientIp(req));
        return catalog.caseDetailById(id);
    }

    @PostMapping("/pricing/sync")
    @PreAuthorize("hasRole('ADMIN')")
    public Map<String, Integer> syncPrices(AuthUser actor, HttpServletRequest req) {
        int updated = priceSync.sync();
        audit.log(actor.id(), "pricing.sync", "items", null, Map.of("updated", updated), WebConfig.clientIp(req));
        return Map.of("updated", updated);
    }

    // ───────── payments ─────────

    @GetMapping("/deposits")
    public List<PaymentService.DepositDto> deposits(@RequestParam(required = false) String status) {
        return payments.adminList(status == null || status.isBlank() ? null : Deposit.Status.valueOf(status.toUpperCase()));
    }

    @GetMapping("/promos")
    public List<PaymentService.PromoDto> promos() {
        return payments.promoList();
    }

    @PostMapping("/promos")
    @PreAuthorize("hasRole('ADMIN')")
    public PaymentService.PromoDto createPromo(AuthUser actor, @RequestBody PaymentService.NewPromo body, HttpServletRequest req) {
        var p = payments.createPromo(body);
        audit.log(actor.id(), "promo.create", "promo", p.id().toString(), Map.of("code", p.code()), WebConfig.clientIp(req));
        return p;
    }

    @PostMapping("/promos/{id}/active")
    @PreAuthorize("hasRole('ADMIN')")
    public PaymentService.PromoDto promoActive(AuthUser actor, @PathVariable UUID id, @RequestBody ActiveRequest body, HttpServletRequest req) {
        var p = payments.setPromoActive(id, body.active());
        audit.log(actor.id(), "promo.active", "promo", id.toString(), Map.of("active", body.active()), WebConfig.clientIp(req));
        return p;
    }

    // ───────── withdrawals ─────────

    @GetMapping("/withdrawals")
    public List<WithdrawalService.WithdrawalDto> withdrawals(@RequestParam(required = false) String status) {
        return withdrawals.adminList(status == null || status.isBlank() ? null : Withdrawal.Status.valueOf(status.toUpperCase()));
    }

    @GetMapping("/withdrawals/{id}/events")
    public List<WithdrawalService.EventDto> withdrawalEvents(@PathVariable UUID id) {
        return withdrawals.events(id);
    }

    @PostMapping("/withdrawals/{id}/approve")
    public WithdrawalService.WithdrawalDto approve(AuthUser actor, @PathVariable UUID id, HttpServletRequest req) {
        var w = withdrawals.approve(id, actor.id());
        audit.log(actor.id(), "withdrawal.approve", "withdrawal", id.toString(), Map.of(), WebConfig.clientIp(req));
        return w;
    }

    @PostMapping("/withdrawals/{id}/reject")
    public WithdrawalService.WithdrawalDto reject(AuthUser actor, @PathVariable UUID id, @RequestBody ReasonRequest body, HttpServletRequest req) {
        var w = withdrawals.reject(id, body.reason() == null ? "Rejected" : body.reason(), actor.id());
        audit.log(actor.id(), "withdrawal.reject", "withdrawal", id.toString(), Map.of("reason", String.valueOf(body.reason())), WebConfig.clientIp(req));
        return w;
    }

    // ───────── audit ─────────

    @GetMapping("/audit")
    public AuditService.AuditPage audit(@RequestParam(required = false) Long cursor, @RequestParam(required = false) String entityType) {
        return audit.list(cursor, entityType);
    }
}
