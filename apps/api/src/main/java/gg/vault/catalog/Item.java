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

@Entity
@Table(name = "items")
@Getter
@Setter
@NoArgsConstructor
public class Item {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "market_hash_name", nullable = false, unique = true)
    private String marketHashName;

    @Column(nullable = false)
    private String name;

    private String weapon;
    private String skin;
    private String wear;

    @Column(name = "stat_trak", nullable = false)
    private boolean statTrak;

    @Column(nullable = false)
    private String rarity;

    @Column(name = "image_url", nullable = false)
    private String imageUrl;

    @Column(name = "price_cents", nullable = false)
    private int priceCents;

    @Column(name = "price_source", nullable = false)
    private String priceSource = "snapshot";

    @Column(name = "price_updated_at", nullable = false)
    private Instant priceUpdatedAt = Instant.now();

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();
}
