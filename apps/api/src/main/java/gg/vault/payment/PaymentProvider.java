package gg.vault.payment;

import java.util.Map;

/**
 * Port for a payment service provider (card acquirer, crypto processor, ...).
 * To go live: implement this for the chosen PSP, register it as a bean and set vault.payments.provider.
 * Card data never touches our servers — providers host the checkout page.
 */
public interface PaymentProvider {

    String id();

    Checkout createCheckout(Deposit deposit, String returnUrl);

    /** Verifies the webhook signature and parses it. Throws if the signature is invalid. */
    WebhookEvent parseWebhook(Map<String, String> headers, String rawBody);

    record Checkout(String externalId, String checkoutUrl) {}

    enum Outcome {
        SUCCEEDED,
        FAILED
    }

    record WebhookEvent(String externalId, Outcome outcome, int amountCents, String eventId) {}
}
