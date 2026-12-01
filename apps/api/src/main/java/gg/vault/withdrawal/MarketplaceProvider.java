package gg.vault.withdrawal;

/**
 * Port for a skin marketplace that buys an item and delivers it to the user's Steam trade URL.
 * We never run our own Steam trade bots (Steam Subscriber Agreement §4.C) — delivery is the marketplace's job.
 * Candidates for a real adapter: marketplaces with a public buy-and-deliver API (verify ToS before integrating).
 */
public interface MarketplaceProvider {

    String id();

    /** Places a purchase that is delivered to `tradeUrl`. Must be idempotent per `idempotencyKey`. */
    String purchase(String marketHashName, int maxPriceCents, String tradeUrl, String idempotencyKey);

    DeliveryStatus status(String externalId);

    enum State {
        PENDING,
        SENT,
        ACCEPTED,
        REVERTED,
        FAILED
    }

    record DeliveryStatus(State state, String reason) {}
}
