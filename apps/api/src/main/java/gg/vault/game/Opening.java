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
@Table(name = "openings")
@Getter
@Setter
@NoArgsConstructor
public class Opening {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "case_id", nullable = false)
    private UUID caseId;

    @Column(name = "case_version_id", nullable = false)
    private UUID caseVersionId;

    @Column(name = "seed_id", nullable = false)
    private UUID seedId;

    @Column(nullable = false)
    private int nonce;

    @Column(nullable = false)
    private double roll;

    @Column(nullable = false)
    private int ticket;

    @Column(name = "item_id", nullable = false)
    private UUID itemId;

    @Column(name = "price_cents", nullable = false)
    private int priceCents;

    @Column(name = "item_price_cents", nullable = false)
    private int itemPriceCents;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();
}
