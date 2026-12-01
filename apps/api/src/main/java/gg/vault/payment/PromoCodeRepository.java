package gg.vault.payment;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

interface PromoCodeRepository extends JpaRepository<PromoCode, UUID> {

    Optional<PromoCode> findByCodeIgnoreCase(String code);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from PromoCode p where p.id = :id")
    Optional<PromoCode> lock(UUID id);

    List<PromoCode> findAllByOrderByCreatedAtDesc();

    @Query(value = "SELECT EXISTS (SELECT 1 FROM promo_redemptions WHERE promo_id = :promoId AND user_id = :userId)", nativeQuery = true)
    boolean redeemedBy(UUID promoId, UUID userId);

    @Modifying
    @Query(value = "INSERT INTO promo_redemptions (promo_id, user_id) VALUES (:promoId, :userId)", nativeQuery = true)
    void insertRedemption(UUID promoId, UUID userId);
}
