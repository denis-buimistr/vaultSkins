package gg.vault.user;

import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface UserRepository extends JpaRepository<User, UUID> {

    Optional<User> findBySteamId(String steamId);

    @Query("select u from User u where (:q is null or lower(u.nickname) like lower(concat('%', :q, '%')) or u.steamId = :q) order by u.createdAt desc")
    Page<User> search(String q, Pageable pageable);
}
