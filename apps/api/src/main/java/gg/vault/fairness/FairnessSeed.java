package gg.vault.fairness;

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
@Table(name = "fairness_seeds")
@Getter
@Setter
@NoArgsConstructor
public class FairnessSeed {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "server_seed_enc", nullable = false)
    private String serverSeedEnc;

    @Column(name = "server_seed_hash", nullable = false)
    private String serverSeedHash;

    @Column(name = "client_seed", nullable = false)
    private String clientSeed;

    @Column(nullable = false)
    private int nonce;

    @Column(nullable = false)
    private boolean active = true;

    @Column(name = "revealed_at")
    private Instant revealedAt;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();
}
