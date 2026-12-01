package gg.vault.game;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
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
@Table(name = "upgrades")
@Getter
@Setter
@NoArgsConstructor
public class Upgrade {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "seed_id", nullable = false)
    private UUID seedId;

    @Column(nullable = false)
    private int nonce;

    @Column(nullable = false)
    private double roll;

    @Column(nullable = false)
    private double chance;

    @Column(name = "stake_cents", nullable = false)
    private int stakeCents;

    @Column(name = "balance_stake_cents", nullable = false)
    private int balanceStakeCents;

    /** Comma-separated inventory item ids consumed by this upgrade. */
    @Column(name = "input_inventory_ids", nullable = false)
    private String inputInventoryIds;

    @Column(name = "target_item_id", nullable = false)
    private UUID targetItemId;

    @Column(name = "target_price_cents", nullable = false)
    private int targetPriceCents;

    @Column(nullable = false)
    private boolean win;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();
}
