package gg.vault.withdrawal;

import gg.vault.catalog.CatalogDtos.ItemDto;
import gg.vault.catalog.CatalogService;
import gg.vault.catalog.Item;
import gg.vault.common.ApiException;
import gg.vault.common.VaultProperties;
import gg.vault.inventory.InventoryItem;
import gg.vault.inventory.InventoryService;
import gg.vault.ledger.Accounts;
import gg.vault.ledger.LedgerService;
import gg.vault.user.User;
import gg.vault.user.UserService;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Limit;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@Service
@RequiredArgsConstructor
public class WithdrawalService {

    static final Duration SENT_TIMEOUT = Duration.ofHours(12);
    static final String HOUSE_WITHDRAWALS = "house:withdrawals";

    private final WithdrawalRepository withdrawals;
    private final WithdrawalEventRepository events;
    private final InventoryService inventory;
    private final CatalogService catalog;
    private final LedgerService ledger;
    private final UserService users;
    private final VaultProperties props;
    private final List<MarketplaceProvider> providerBeans;

    public record WithdrawalDto(UUID id, String status, String provider, ItemDto item, int priceCents, String externalId, String failureReason,
                                Instant nextActionAt, Instant createdAt, Instant updatedAt, UUID userId) {}

    public record EventDto(String fromStatus, String toStatus, String note, Instant createdAt) {}

    MarketplaceProvider provider(String id) {
        return providerBeans.stream().filter(p -> p.id().equals(id)).findFirst().orElseThrow(() -> new IllegalStateException("No marketplace provider " + id));
    }

    @Transactional
    public WithdrawalDto request(UUID userId, UUID inventoryItemId) {
        User u = users.requireActive(userId);
        if (u.getTradeUrl() == null) throw new ApiException("TRADE_URL_REQUIRED", "Set your Steam trade URL first");
        long deposited = ledger.userTotalByKinds(userId, List.of("deposit"));
        if (deposited < props.withdrawals().minDepositsCents()) {
            throw new ApiException("DEPOSIT_REQUIRED", "Deposit at least the minimum amount before withdrawing", HttpStatus.FORBIDDEN,
                    Map.of("requiredCents", props.withdrawals().minDepositsCents(), "depositedCents", deposited));
        }
        InventoryItem inv = inventory.lockOne(userId, inventoryItemId);
        Item item = catalog.item(inv.getItemId());
        inventory.setStatus(inv, InventoryItem.Status.WITHDRAWING);

        Withdrawal w = new Withdrawal();
        w.setUserId(userId);
        w.setInventoryItemId(inv.getId());
        w.setItemId(item.getId());
        w.setPriceCents(item.getPriceCents());
        w.setProvider(props.withdrawals().provider());
        w.setTradeUrl(u.getTradeUrl());
        boolean review = item.getPriceCents() >= props.withdrawals().manualReviewCents();
        w.setStatus(review ? Withdrawal.Status.MANUAL_REVIEW : Withdrawal.Status.REQUESTED);
        w.setNextActionAt(review ? null : Instant.now());
        withdrawals.saveAndFlush(w);
        log(w, null, w.getStatus(), review ? "Above manual review threshold" : null, null);
        return toDto(w, item);
    }

    @Transactional
    public WithdrawalDto cancelByUser(UUID userId, UUID id) {
        Withdrawal w = withdrawals.lock(id).filter(x -> x.getUserId().equals(userId)).orElseThrow(() -> ApiException.notFound("Withdrawal"));
        if (!Withdrawal.Status.USER_CANCELLABLE.contains(w.getStatus())) throw new ApiException("NOT_CANCELLABLE", "Withdrawal is already being processed", HttpStatus.CONFLICT);
        returnToInventory(w, Withdrawal.Status.CANCELLED, "Cancelled by user", userId);
        return toDto(w, catalog.item(w.getItemId()));
    }

    @Transactional
    public WithdrawalDto approve(UUID id, UUID actor) {
        Withdrawal w = withdrawals.lock(id).orElseThrow(() -> ApiException.notFound("Withdrawal"));
        if (w.getStatus() != Withdrawal.Status.MANUAL_REVIEW) throw new ApiException("INVALID_STATE", "Not awaiting review", HttpStatus.CONFLICT);
        transition(w, Withdrawal.Status.REQUESTED, "Approved", actor);
        w.setNextActionAt(Instant.now());
        return toDto(w, catalog.item(w.getItemId()));
    }

    @Transactional
    public WithdrawalDto reject(UUID id, String reason, UUID actor) {
        Withdrawal w = withdrawals.lock(id).orElseThrow(() -> ApiException.notFound("Withdrawal"));
        if (w.getStatus() != Withdrawal.Status.MANUAL_REVIEW && w.getStatus() != Withdrawal.Status.REQUESTED) {
            throw new ApiException("INVALID_STATE", "Cannot reject at this stage", HttpStatus.CONFLICT);
        }
        w.setFailureReason(reason);
        returnToInventory(w, Withdrawal.Status.CANCELLED, "Rejected: " + reason, actor);
        return toDto(w, catalog.item(w.getItemId()));
    }

    /** One step of the state machine for a due withdrawal. Called by the processor, one transaction per withdrawal. */
    @Transactional
    public void advance(UUID id) {
        Withdrawal w = withdrawals.lock(id).orElse(null);
        if (w == null || w.getStatus().isFinal() || w.getNextActionAt() == null || w.getNextActionAt().isAfter(Instant.now())) return;
        MarketplaceProvider mp = provider(w.getProvider());
        Item item = catalog.item(w.getItemId());
        long step = props.withdrawals().sandboxStepSeconds();
        switch (w.getStatus()) {
            case REQUESTED -> {
                String ext = mp.purchase(item.getMarketHashName(), (int) Math.round(w.getPriceCents() * 1.1), w.getTradeUrl(), "wd:" + w.getId());
                w.setExternalId(ext);
                ledger.post(LedgerService.tx("withdrawal_purchase").user(w.getUserId()).idempotencyKey("wd-purchase:" + w.getId())
                        .meta("withdrawalId", w.getId().toString()).meta("item", item.getMarketHashName())
                        .transfer(HOUSE_WITHDRAWALS, Accounts.marketplace(w.getProvider()), w.getPriceCents()));
                transition(w, Withdrawal.Status.PURCHASING, "Order " + ext, null);
                w.setNextActionAt(Instant.now().plusSeconds(step));
            }
            case PURCHASING, SENT -> {
                var st = mp.status(w.getExternalId());
                switch (st.state()) {
                    case PENDING -> w.setNextActionAt(Instant.now().plusSeconds(step));
                    case SENT -> {
                        if (w.getStatus() != Withdrawal.Status.SENT) transition(w, Withdrawal.Status.SENT, "Trade offer sent", null);
                        if (w.getUpdatedAt().plus(SENT_TIMEOUT).isBefore(Instant.now())) fail(w, "Trade offer was not accepted in time");
                        else w.setNextActionAt(Instant.now().plusSeconds(step));
                    }
                    case ACCEPTED -> {
                        transition(w, Withdrawal.Status.PROTECTION_WINDOW, "Accepted; Steam trade protection window", null);
                        inventory.setStatus(inventory.get(w.getInventoryItemId()), InventoryItem.Status.WITHDRAWN);
                        w.setNextActionAt(Instant.now().plusSeconds(props.withdrawals().tradeProtectionSeconds()));
                    }
                    case FAILED, REVERTED -> fail(w, st.reason() == null ? "Delivery failed" : st.reason());
                }
            }
            case PROTECTION_WINDOW -> {
                var st = mp.status(w.getExternalId());
                if (st.state() == MarketplaceProvider.State.REVERTED) {
                    // the seller reverted the trade within Steam's protection window — marketplace refunds us, user keeps the claim
                    fail(w, "Trade was reverted during protection window");
                } else {
                    transition(w, Withdrawal.Status.SETTLED, "Settled", null);
                    w.setNextActionAt(null);
                }
            }
            default -> w.setNextActionAt(null);
        }
        w.setUpdatedAt(Instant.now());
    }

    private void fail(Withdrawal w, String reason) {
        boolean purchased = w.getExternalId() != null;
        if (purchased) {
            ledger.post(LedgerService.tx("withdrawal_refund").user(w.getUserId()).idempotencyKey("wd-refund:" + w.getId())
                    .meta("withdrawalId", w.getId().toString())
                    .transfer(Accounts.marketplace(w.getProvider()), HOUSE_WITHDRAWALS, w.getPriceCents()));
        }
        w.setFailureReason(reason);
        returnToInventory(w, Withdrawal.Status.FAILED, reason, null);
    }

    private void returnToInventory(Withdrawal w, Withdrawal.Status to, String note, UUID actor) {
        InventoryItem inv = inventory.get(w.getInventoryItemId());
        inventory.setStatus(inv, InventoryItem.Status.OWNED);
        transition(w, to, note, actor);
        w.setNextActionAt(null);
    }

    private void transition(Withdrawal w, Withdrawal.Status to, String note, UUID actor) {
        Withdrawal.Status from = w.getStatus();
        w.setStatus(to);
        w.setUpdatedAt(Instant.now());
        withdrawals.save(w);
        log(w, from, to, note, actor);
    }

    private void log(Withdrawal w, Withdrawal.Status from, Withdrawal.Status to, String note, UUID actor) {
        WithdrawalEvent e = new WithdrawalEvent();
        e.setWithdrawalId(w.getId());
        e.setFromStatus(from == null ? null : from.name());
        e.setToStatus(to.name());
        e.setNote(note);
        e.setActorUserId(actor);
        events.save(e);
    }

    @Transactional(readOnly = true)
    public List<UUID> dueIds() {
        return withdrawals.dueIds(Instant.now(), 20);
    }

    @Transactional(readOnly = true)
    public List<WithdrawalDto> list(UUID userId) {
        return toDtos(withdrawals.findByUserIdOrderByCreatedAtDesc(userId, Limit.of(50)));
    }

    @Transactional(readOnly = true)
    public List<WithdrawalDto> adminList(Withdrawal.Status status) {
        return toDtos(status == null ? withdrawals.findAllByOrderByCreatedAtDesc(Limit.of(200)) : withdrawals.findByStatusOrderByCreatedAtDesc(status, Limit.of(200)));
    }

    @Transactional(readOnly = true)
    public List<EventDto> events(UUID withdrawalId) {
        return events.findByWithdrawalIdOrderByIdAsc(withdrawalId).stream().map(e -> new EventDto(e.getFromStatus(), e.getToStatus(), e.getNote(), e.getCreatedAt())).toList();
    }

    private List<WithdrawalDto> toDtos(List<Withdrawal> list) {
        Map<UUID, Item> items = catalog.itemsByIds(list.stream().map(Withdrawal::getItemId).toList());
        return list.stream().map(w -> toDto(w, items.get(w.getItemId()))).toList();
    }

    WithdrawalDto toDto(Withdrawal w, Item item) {
        return new WithdrawalDto(w.getId(), w.getStatus().name().toLowerCase(), w.getProvider(), ItemDto.of(item), w.getPriceCents(), w.getExternalId(),
                w.getFailureReason(), w.getNextActionAt(), w.getCreatedAt(), w.getUpdatedAt(), w.getUserId());
    }
}
