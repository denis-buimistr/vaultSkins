package gg.vault.catalog;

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

/** Immutable snapshot of a case's contents, odds and price. */
@Entity
@Table(name = "case_versions")
@Getter
@Setter
@NoArgsConstructor
public class CaseVersion {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "case_id", nullable = false)
    private UUID caseId;

    @Column(nullable = false)
    private int version;

    @Column(name = "price_cents", nullable = false)
    private int priceCents;

    @Column(name = "total_weight", nullable = false)
    private int totalWeight;

    @Column(name = "rtp_at_publish", nullable = false)
    private double rtpAtPublish;

    private String notes;

    @Column(name = "created_by")
    private UUID createdBy;

    @Column(name = "published_at", nullable = false)
    private Instant publishedAt = Instant.now();
}
