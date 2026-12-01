package gg.vault.payment;

import gg.vault.common.ApiException;
import gg.vault.common.Crypto;
import gg.vault.common.VaultProperties;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

/**
 * Sandbox PSP: hosted checkout page is rendered by our web app (/checkout/sandbox/{id}),
 * webhooks are HMAC-SHA256 signed exactly like a real provider would do it.
 * No real money moves. Replace with a real provider adapter once a merchant account exists.
 */
@Component
@RequiredArgsConstructor
public class SandboxPaymentProvider implements PaymentProvider {

    public static final String ID = "sandbox";
    public static final String SIGNATURE_HEADER = "x-sandbox-signature";

    private final VaultProperties props;
    private final JsonMapper json;

    record SandboxWebhook(String eventId, String externalId, String status, int amountCents) {}

    @Override
    public String id() {
        return ID;
    }

    @Override
    public Checkout createCheckout(Deposit deposit, String returnUrl) {
        String externalId = "sbx_" + Crypto.randomToken(12);
        return new Checkout(externalId, props.webUrl() + "/checkout/sandbox/" + deposit.getId());
    }

    @Override
    public WebhookEvent parseWebhook(Map<String, String> headers, String rawBody) {
        String sig = headers.get(SIGNATURE_HEADER);
        if (sig == null || !Crypto.constantTimeEquals(sig, sign(rawBody))) {
            throw new ApiException("INVALID_SIGNATURE", "Invalid webhook signature", HttpStatus.UNAUTHORIZED);
        }
        SandboxWebhook w = json.readValue(rawBody, SandboxWebhook.class);
        Outcome outcome = "succeeded".equals(w.status()) ? Outcome.SUCCEEDED : Outcome.FAILED;
        return new WebhookEvent(w.externalId(), outcome, w.amountCents(), w.eventId());
    }

    /** Builds a signed webhook as the provider would send it (used by the sandbox checkout page). */
    public SignedWebhook simulate(Deposit d, boolean success) {
        String body = json.writeValueAsString(new SandboxWebhook("evt_" + Crypto.randomToken(10), d.getExternalId(), success ? "succeeded" : "failed", d.getAmountCents()));
        return new SignedWebhook(body, sign(body));
    }

    public record SignedWebhook(String body, String signature) {}

    String sign(String body) {
        return Crypto.hmacSha256Hex(props.payments().webhookSecret(), body);
    }
}
