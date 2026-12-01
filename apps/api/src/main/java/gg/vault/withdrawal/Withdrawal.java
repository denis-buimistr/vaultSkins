package gg.vault.withdrawal;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.EnumSet;
import java.util.Set;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "withdrawals")
@Getter
@Setter
@NoArgsConstructor
public class Withdrawal {

    /**
     * REQUESTED → (MANUAL_REVIEW →) PURCHASING → SENT → PROTECTION_WINDOW → SETTLED
     * Any non-final state may go to FAILED / CANCELLED (item returned to inventory).
     */
    public enum Status {
        REQUESTED,
        MANUAL_REVIEW,
        PURCHASING,
        SENT,
        PROTECTION_WINDOW,
        SETTLED,
        FAILED,
        CANCELLED;

        public boolean isFinal() {
            return this == SETTLED || this == FAILED || this == CANCELLED;
        }

        static final Set<Status> USER_CANCELLABLE = EnumSet.of(REQUESTED, MANUAL_REVIEW);
    }

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "inventory_item_id", nullable = false, unique = true)
    private UUID inventoryItemId;

    @Column(name = "item_id", nullable = false)
    private UUID itemId;

    @Column(name = "price_cents", nullable = false)
    private int priceCents;

    @Column(nullable = false)
    private String provider;

    @Column(name = "external_id")
    private String externalId;

    @Column(name = "trade_url", nullable = false)
    private String tradeUrl;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Status status = Status.REQUESTED;

    @Column(name = "failure_reason")
    private String failureReason;

    @Column(name = "next_action_at")
    private Instant nextActionAt;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();
}
