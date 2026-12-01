package gg.vault.catalog;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Public DTOs of the catalog module. */
public final class CatalogDtos {

    private CatalogDtos() {}

    public static final Map<String, String> RARITY_COLORS = Map.of(
            "rarity_common_weapon", "#b0c3d9",
            "rarity_uncommon_weapon", "#5e98d9",
            "rarity_rare_weapon", "#4b69ff",
            "rarity_mythical_weapon", "#8847ff",
            "rarity_legendary_weapon", "#d32ce6",
            "rarity_ancient_weapon", "#eb4b4b",
            "rare_special", "#e4ae39");

    public record ItemDto(
            UUID id,
            String marketHashName,
            String name,
            String weapon,
            String skin,
            String wear,
            boolean statTrak,
            String rarity,
            String rarityColor,
            String imageUrl,
            int priceCents) {

        public static ItemDto of(Item i) {
            return new ItemDto(i.getId(), i.getMarketHashName(), i.getName(), i.getWeapon(), i.getSkin(), i.getWear(), i.isStatTrak(),
                    i.getRarity(), RARITY_COLORS.getOrDefault(i.getRarity(), "#b0c3d9"), i.getImageUrl(), i.getPriceCents());
        }
    }

    public record CaseSummaryDto(
            UUID id, String slug, String name, String category, String imageUrl, int priceCents, double rtp, int itemCount, String badge, String status,
            String theme, int topItemPriceCents) {}

    public record CaseItemDto(ItemDto item, int weight, double oddsPercent, long ticketFrom, long ticketTo) {}

    public record CaseDetailDto(
            UUID id,
            String slug,
            String name,
            String description,
            String category,
            String imageUrl,
            String badge,
            String theme,
            int priceCents,
            double rtp,
            double rtpAtPublish,
            double expectedValueCents,
            UUID versionId,
            int version,
            int totalWeight,
            Instant publishedAt,
            List<CaseItemDto> items) {}

    public record CaseVersionDto(UUID id, int version, int priceCents, int totalWeight, double rtpAtPublish, String notes, Instant publishedAt) {}

    /** Everything a game needs to resolve an opening. Items are in position order. */
    public record OpenableCase(GameCase gameCase, CaseVersion version, List<Item> items, int[] weights) {}
}
