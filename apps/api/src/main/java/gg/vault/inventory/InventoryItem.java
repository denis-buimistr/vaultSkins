package gg.vault.inventory;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "inventory_items")
@Getter
@Setter
@NoArgsConstructor
public class InventoryItem {

    public enum Status {
        OWNED,
        SOLD,
        UPGRADED,
        WITHDRAWING,
        WITHDRAWN
    }

    public enum Source {
        CASE,
        UPGRADE,
        ADMIN,
        REFUND
    }

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "item_id", nullable = false)
    private UUID itemId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Status status = Status.OWNED;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Source source;

    @Column(name = "source_ref")
    private UUID sourceRef;

    @Column(name = "acquired_price_cents", nullable = false)
    private int acquiredPriceCents;

    @Column(name = "sold_price_cents")
    private Integer soldPriceCents;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    public void transition(Status next) {
        this.status = next;
        this.updatedAt = Instant.now();
    }
}
