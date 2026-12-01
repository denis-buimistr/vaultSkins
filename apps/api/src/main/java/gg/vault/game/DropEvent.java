package gg.vault.game;

import java.time.Instant;
import java.util.UUID;

/** Published after a case opening or a winning upgrade commits. Consumed by the live feed. */
public record DropEvent(
        UUID id,
        UUID userId,
        String nickname,
        String avatarUrl,
        String itemName,
        String itemImageUrl,
        String rarityColor,
        int priceCents,
        String source,
        String caseSlug,
        String caseImageUrl,
        Instant at) {}
