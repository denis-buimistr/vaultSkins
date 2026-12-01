package gg.vault.inventory;

import gg.vault.catalog.CatalogDtos.ItemDto;
import gg.vault.catalog.CatalogService;
import gg.vault.catalog.Item;
import gg.vault.common.ApiException;
import gg.vault.ledger.Accounts;
import gg.vault.ledger.LedgerService;
import java.time.Instant;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Limit;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class InventoryService {

    private static final Instant FAR_FUTURE = Instant.parse("9999-12-31T00:00:00Z");

    private final InventoryRepository repo;
    private final CatalogService catalog;
    private final LedgerService ledger;

    public record InventoryItemDto(UUID id, String status, String source, Instant createdAt, int acquiredPriceCents, Integer soldPriceCents, ItemDto item) {}

    public record InventoryPage(List<InventoryItemDto> items, String nextCursor, long ownedCount, long ownedValueCents) {}

    public record SellResult(int sold, long creditedCents, long balanceCents) {}

    @Transactional(propagation = Propagation.MANDATORY)
    public InventoryItem grant(UUID userId, Item item, InventoryItem.Source source, UUID sourceRef) {
        InventoryItem inv = new InventoryItem();
        inv.setUserId(userId);
        inv.setItemId(item.getId());
        inv.setSource(source);
        inv.setSourceRef(sourceRef);
        inv.setAcquiredPriceCents(item.getPriceCents());
        return repo.save(inv);
    }

    /** Locks the given items and verifies they all belong to the user and are OWNED. */
    @Transactional(propagation = Propagation.MANDATORY)
    public List<InventoryItem> lockOwned(UUID userId, Collection<UUID> ids) {
        if (ids.isEmpty()) return List.of();
        if (new HashSet<>(ids).size() != ids.size()) throw new ApiException("DUPLICATE_ITEMS", "Duplicate items selected");
        List<InventoryItem> locked = repo.lockByIds(userId, ids);
        if (locked.size() != ids.size() || locked.stream().anyMatch(i -> i.getStatus() != InventoryItem.Status.OWNED)) {
            throw new ApiException("ITEM_UNAVAILABLE", "Some items are no longer available", HttpStatus.CONFLICT);
        }
        return locked;
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public InventoryItem lockOne(UUID userId, UUID id) {
        return lockOwned(userId, List.of(id)).getFirst();
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void setStatus(InventoryItem item, InventoryItem.Status status) {
        item.transition(status);
        repo.save(item);
    }

    @Transactional(readOnly = true)
    public InventoryPage page(UUID userId, InventoryItem.Status status, Instant before) {
        int limit = 48;
        Instant b = before == null ? FAR_FUTURE : before;
        List<InventoryItem> rows = status == null ? repo.pageAll(userId, b, Limit.of(limit + 1)) : repo.pageByStatus(userId, status, b, Limit.of(limit + 1));
        List<InventoryItem> pageRows = rows.stream().limit(limit).toList();
        Map<UUID, Item> items = catalog.itemsByIds(pageRows.stream().map(InventoryItem::getItemId).toList());
        List<InventoryItemDto> dto = pageRows.stream().map(i -> toDto(i, items.get(i.getItemId()))).toList();
        long ownedValue = ownedValue(userId);
        return new InventoryPage(dto, rows.size() > limit ? pageRows.getLast().getCreatedAt().toString() : null,
                repo.countByUserIdAndStatus(userId, InventoryItem.Status.OWNED), ownedValue);
    }

    @Transactional(readOnly = true)
    public long ownedValue(UUID userId) {
        List<InventoryItem> owned = repo.pageByStatus(userId, InventoryItem.Status.OWNED, FAR_FUTURE, Limit.of(5000));
        Map<UUID, Item> items = catalog.itemsByIds(owned.stream().map(InventoryItem::getItemId).toList());
        return owned.stream().mapToLong(i -> items.get(i.getItemId()).getPriceCents()).sum();
    }

    /** Sells items back to the house at the current market price. */
    @Transactional
    public SellResult sell(UUID userId, List<UUID> ids, boolean all) {
        List<InventoryItem> locked = all ? repo.lockAllWithStatus(userId, InventoryItem.Status.OWNED) : lockOwned(userId, ids);
        if (locked.isEmpty()) throw new ApiException("NOTHING_TO_SELL", "No items to sell");
        if (locked.size() > 500) throw new ApiException("TOO_MANY_ITEMS", "Sell at most 500 items at once");
        Map<UUID, Item> items = catalog.itemsByIds(locked.stream().map(InventoryItem::getItemId).toList());
        long total = 0;
        for (InventoryItem inv : locked) {
            int price = items.get(inv.getItemId()).getPriceCents();
            inv.setSoldPriceCents(price);
            inv.transition(InventoryItem.Status.SOLD);
            total += price;
        }
        repo.saveAll(locked);
        var res = ledger.post(LedgerService.tx("item_sell").user(userId)
                .meta("count", locked.size())
                .meta("inventoryIds", locked.stream().map(i -> i.getId().toString()).toList())
                .transfer(Accounts.HOUSE_BUYBACK, Accounts.userCash(userId), total));
        return new SellResult(locked.size(), total, res.userBalanceAfter() == null ? ledger.balance(userId) : res.userBalanceAfter());
    }

    public InventoryItemDto toDto(InventoryItem i, Item item) {
        return new InventoryItemDto(i.getId(), i.getStatus().name().toLowerCase(), i.getSource().name().toLowerCase(), i.getCreatedAt(),
                i.getAcquiredPriceCents(), i.getSoldPriceCents(), ItemDto.of(item));
    }

    @Transactional(readOnly = true)
    public InventoryItem get(UUID id) {
        return repo.findById(id).orElseThrow(() -> ApiException.notFound("Inventory item"));
    }
}
