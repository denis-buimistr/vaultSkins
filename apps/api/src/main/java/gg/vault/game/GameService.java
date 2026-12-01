package gg.vault.game;

import gg.vault.catalog.CatalogDtos.ItemDto;
import gg.vault.catalog.CatalogDtos.OpenableCase;
import gg.vault.catalog.CatalogService;
import gg.vault.catalog.Economy;
import gg.vault.catalog.Item;
import gg.vault.common.ApiException;
import gg.vault.common.VaultProperties;
import gg.vault.fairness.Fairness;
import gg.vault.fairness.FairnessService;
import gg.vault.inventory.InventoryItem;
import gg.vault.inventory.InventoryService;
import gg.vault.ledger.Accounts;
import gg.vault.ledger.LedgerService;
import gg.vault.user.User;
import gg.vault.user.UserService;
import io.micrometer.core.instrument.MeterRegistry;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Limit;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class GameService {

    private static final Instant FAR_FUTURE = Instant.parse("9999-12-31T00:00:00Z");

    private final UserService users;
    private final CatalogService catalog;
    private final FairnessService fairness;
    private final LedgerService ledger;
    private final InventoryService inventory;
    private final OpeningRepository openings;
    private final UpgradeRepository upgrades;
    private final ApplicationEventPublisher events;
    private final VaultProperties props;
    private final MeterRegistry metrics;

    public record OpeningResult(UUID openingId, UUID inventoryItemId, ItemDto item, double roll, int ticket, int nonce, String serverSeedHash, String clientSeed) {}

    public record OpenResponse(List<OpeningResult> results, long balanceCents, UUID caseVersionId) {}

    public record UpgradeRequest(List<UUID> inventoryIds, long balanceStakeCents, UUID targetItemId) {}

    public record UpgradeResponse(UUID upgradeId, boolean win, double chance, double roll, int nonce, String serverSeedHash, String clientSeed,
                                  ItemDto target, UUID inventoryItemId, long balanceCents) {}

    public record OpeningHistoryDto(UUID id, String caseSlug, UUID caseVersionId, int priceCents, ItemDto item, double roll, int ticket, int nonce, UUID seedId, Instant createdAt) {}

    public record UpgradeHistoryDto(UUID id, boolean win, double chance, double roll, int nonce, int stakeCents, ItemDto target, UUID seedId, Instant createdAt) {}

    public record HistoryPage<T>(List<T> items, String nextCursor) {}

    @Transactional
    public OpenResponse openCase(UUID userId, String slug, int count) {
        if (count < 1 || count > props.game().maxOpenCount()) throw new ApiException("INVALID_COUNT", "Count must be 1-" + props.game().maxOpenCount());
        User user = requirePlayable(userId);
        OpenableCase oc = catalog.openable(slug);
        long total = (long) oc.version().getPriceCents() * count;

        var debit = ledger.post(LedgerService.tx("case_open").user(userId)
                .meta("case", slug).meta("caseVersionId", oc.version().getId().toString()).meta("count", count)
                .transfer(Accounts.userCash(userId), Accounts.HOUSE_CASES, total));

        List<OpeningResult> results = new ArrayList<>(count);
        for (int k = 0; k < count; k++) {
            FairnessService.Roll roll = fairness.nextRoll(userId);
            int idx = Fairness.pickWeighted(oc.weights(), roll.value());
            Item item = oc.items().get(idx);

            Opening o = new Opening();
            o.setUserId(userId);
            o.setCaseId(oc.gameCase().getId());
            o.setCaseVersionId(oc.version().getId());
            o.setSeedId(roll.seedId());
            o.setNonce(roll.nonce());
            o.setRoll(roll.value());
            o.setTicket(Fairness.rollToTicket(roll.value(), oc.version().getTotalWeight()));
            o.setItemId(item.getId());
            o.setPriceCents(oc.version().getPriceCents());
            o.setItemPriceCents(item.getPriceCents());
            openings.save(o);

            InventoryItem inv = inventory.grant(userId, item, InventoryItem.Source.CASE, o.getId());
            results.add(new OpeningResult(o.getId(), inv.getId(), ItemDto.of(item), roll.value(), o.getTicket(), roll.nonce(), roll.serverSeedHash(), roll.clientSeed()));

            events.publishEvent(new DropEvent(o.getId(), userId, user.getNickname(), user.getAvatarUrl(), item.getName(), item.getImageUrl(),
                    ItemDto.of(item).rarityColor(), item.getPriceCents(), "case", slug, oc.gameCase().getImageUrl(), o.getCreatedAt()));
        }
        metrics.counter("vault.case.openings", "case", slug).increment(count);
        return new OpenResponse(results, debit.userBalanceAfter(), oc.version().getId());
    }

    @Transactional
    public UpgradeResponse upgrade(UUID userId, UpgradeRequest req) {
        User user = requirePlayable(userId);
        List<UUID> ids = req.inventoryIds() == null ? List.of() : req.inventoryIds();
        if (ids.size() > 10) throw new ApiException("TOO_MANY_ITEMS", "Use at most 10 items");
        if (req.balanceStakeCents() < 0) throw new ApiException("INVALID_STAKE", "Stake must be >= 0");
        Item target = catalog.item(req.targetItemId());

        List<InventoryItem> inputs = inventory.lockOwned(userId, ids);
        Map<UUID, Item> inputItems = catalog.itemsByIds(inputs.stream().map(InventoryItem::getItemId).toList());
        long itemsValue = inputs.stream().mapToLong(i -> inputItems.get(i.getItemId()).getPriceCents()).sum();
        long stake = itemsValue + req.balanceStakeCents();
        if (stake <= 0) throw new ApiException("INVALID_STAKE", "Select items or add balance");
        if (target.getPriceCents() <= stake) throw new ApiException("TARGET_TOO_CHEAP", "Target must be worth more than your stake");
        double chance = Economy.upgradeChance(stake, target.getPriceCents(), props.game().upgradeHouseEdge());
        if (chance < Economy.UPGRADE_MIN_CHANCE) throw new ApiException("CHANCE_TOO_LOW", "Chance must be at least 1%");

        long balanceAfter;
        if (req.balanceStakeCents() > 0) {
            balanceAfter = ledger.post(LedgerService.tx("upgrade_stake").user(userId).meta("target", target.getMarketHashName())
                    .transfer(Accounts.userCash(userId), Accounts.HOUSE_UPGRADES, req.balanceStakeCents())).userBalanceAfter();
        } else {
            balanceAfter = ledger.balance(userId);
        }
        for (InventoryItem i : inputs) inventory.setStatus(i, InventoryItem.Status.UPGRADED);

        FairnessService.Roll roll = fairness.nextRoll(userId);
        boolean win = roll.value() < chance;

        Upgrade u = new Upgrade();
        u.setUserId(userId);
        u.setSeedId(roll.seedId());
        u.setNonce(roll.nonce());
        u.setRoll(roll.value());
        u.setChance(chance);
        u.setStakeCents((int) stake);
        u.setBalanceStakeCents((int) req.balanceStakeCents());
        u.setInputInventoryIds(inputs.stream().map(i -> i.getId().toString()).collect(Collectors.joining(",")));
        u.setTargetItemId(target.getId());
        u.setTargetPriceCents(target.getPriceCents());
        u.setWin(win);
        upgrades.save(u);

        UUID invId = null;
        if (win) {
            invId = inventory.grant(userId, target, InventoryItem.Source.UPGRADE, u.getId()).getId();
            events.publishEvent(new DropEvent(u.getId(), userId, user.getNickname(), user.getAvatarUrl(), target.getName(), target.getImageUrl(),
                    ItemDto.of(target).rarityColor(), target.getPriceCents(), "upgrade", null, null, u.getCreatedAt()));
        }
        metrics.counter("vault.upgrades", "win", String.valueOf(win)).increment();
        return new UpgradeResponse(u.getId(), win, chance, roll.value(), roll.nonce(), roll.serverSeedHash(), roll.clientSeed(), ItemDto.of(target), invId, balanceAfter);
    }

    @Transactional(readOnly = true)
    public HistoryPage<OpeningHistoryDto> openingHistory(UUID userId, Instant before) {
        int limit = 30;
        List<Opening> rows = openings.page(userId, before == null ? FAR_FUTURE : before, Limit.of(limit + 1));
        List<Opening> page = rows.stream().limit(limit).toList();
        Map<UUID, Item> items = catalog.itemsByIds(page.stream().map(Opening::getItemId).toList());
        Map<UUID, String> slugs = new java.util.HashMap<>();
        for (var c : catalog.allCases()) slugs.put(c.id(), c.slug());
        return new HistoryPage<>(page.stream().map(o -> new OpeningHistoryDto(o.getId(), slugs.get(o.getCaseId()), o.getCaseVersionId(), o.getPriceCents(),
                        ItemDto.of(items.get(o.getItemId())), o.getRoll(), o.getTicket(), o.getNonce(), o.getSeedId(), o.getCreatedAt())).toList(),
                rows.size() > limit ? page.getLast().getCreatedAt().toString() : null);
    }

    @Transactional(readOnly = true)
    public HistoryPage<UpgradeHistoryDto> upgradeHistory(UUID userId, Instant before) {
        int limit = 30;
        List<Upgrade> rows = upgrades.page(userId, before == null ? FAR_FUTURE : before, Limit.of(limit + 1));
        List<Upgrade> page = rows.stream().limit(limit).toList();
        Map<UUID, Item> items = catalog.itemsByIds(page.stream().map(Upgrade::getTargetItemId).toList());
        return new HistoryPage<>(page.stream().map(u -> new UpgradeHistoryDto(u.getId(), u.isWin(), u.getChance(), u.getRoll(), u.getNonce(), u.getStakeCents(),
                        ItemDto.of(items.get(u.getTargetItemId())), u.getSeedId(), u.getCreatedAt())).toList(),
                rows.size() > limit ? page.getLast().getCreatedAt().toString() : null);
    }

    private User requirePlayable(UUID userId) {
        User u = users.requireActive(userId);
        if (u.getAgeConfirmedAt() == null) throw new ApiException("AGE_NOT_CONFIRMED", "Confirm you are 18+ to play", HttpStatus.FORBIDDEN);
        if (u.isSelfExcluded()) throw new ApiException("SELF_EXCLUDED", "Self-exclusion is active", HttpStatus.FORBIDDEN);
        return u;
    }
}
