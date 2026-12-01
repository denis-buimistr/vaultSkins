package gg.vault.inventory;

import gg.vault.common.AuthUser;
import gg.vault.common.RateLimit;
import gg.vault.user.UserService;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/inventory")
@RequiredArgsConstructor
public class InventoryController {

    private final InventoryService inventory;
    private final UserService users;

    public record SellRequest(@Size(max = 500) List<UUID> ids, boolean all) {}

    @GetMapping
    public InventoryService.InventoryPage list(AuthUser user, @RequestParam(required = false) String status, @RequestParam(required = false) String cursor) {
        InventoryItem.Status st = status == null || status.isBlank() || status.equals("all") ? null : InventoryItem.Status.valueOf(status.toUpperCase());
        return inventory.page(user.id(), st, cursor == null ? null : Instant.parse(cursor));
    }

    @PostMapping("/sell")
    @RateLimit(limit = 30, windowSeconds = 60)
    public InventoryService.SellResult sell(AuthUser user, @RequestBody SellRequest body) {
        users.requireActive(user.id());
        return inventory.sell(user.id(), body.ids() == null ? List.of() : body.ids(), body.all());
    }
}
