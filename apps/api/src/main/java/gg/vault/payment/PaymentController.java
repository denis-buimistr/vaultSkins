package gg.vault.payment;

import gg.vault.common.AuthUser;
import gg.vault.common.RateLimit;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/payments")
@RequiredArgsConstructor
public class PaymentController {

    private final PaymentService payments;

    public record SandboxCompleteRequest(boolean success) {}

    public record PromoRequest(String code) {}

    @EventListener(ApplicationReadyEvent.class)
    public void seedPromos() {
        payments.ensureDefaultPromos();
    }

    @GetMapping("/methods")
    public Map<String, Object> methods() {
        return Map.of("methods", payments.methods(), "sandbox", payments.isSandbox());
    }

    @PostMapping("/deposits")
    @RateLimit(limit = 10, windowSeconds = 60)
    public PaymentService.DepositDto create(AuthUser user, @RequestBody PaymentService.CreateDeposit body) {
        return payments.create(user.id(), body);
    }

    @GetMapping("/deposits")
    public List<PaymentService.DepositDto> list(AuthUser user) {
        return payments.list(user.id());
    }

    @GetMapping("/deposits/{id}")
    public PaymentService.DepositDto get(AuthUser user, @PathVariable UUID id) {
        return payments.get(user.id(), id);
    }

    @PostMapping("/sandbox/{id}/complete")
    @RateLimit(limit = 10, windowSeconds = 60)
    public PaymentService.DepositDto completeSandbox(AuthUser user, @PathVariable UUID id, @RequestBody SandboxCompleteRequest body) {
        return payments.completeSandbox(user.id(), id, body.success());
    }

    @PostMapping("/promo/redeem")
    @RateLimit(limit = 10, windowSeconds = 300)
    public Map<String, Long> redeem(AuthUser user, @RequestBody PromoRequest body) {
        return Map.of("balanceCents", payments.redeemBalancePromo(user.id(), body.code() == null ? "" : body.code()));
    }

    /** Provider → us. Authenticated by signature, CSRF-exempt (see SecurityConfig). */
    @PostMapping("/webhooks/{provider}")
    @RateLimit(limit = 600, windowSeconds = 60)
    public Map<String, String> webhook(@PathVariable String provider, @RequestBody String rawBody, HttpServletRequest req) {
        Map<String, String> headers = new HashMap<>();
        for (String name : Collections.list(req.getHeaderNames())) headers.put(name.toLowerCase(), req.getHeader(name));
        payments.handleWebhook(provider, headers, rawBody);
        return Map.of("status", "ok");
    }
}
