package gg.vault.withdrawal;

import gg.vault.common.AuthUser;
import gg.vault.common.RateLimit;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/withdrawals")
@RequiredArgsConstructor
public class WithdrawalController {

    private final WithdrawalService withdrawals;

    public record WithdrawRequest(UUID inventoryItemId) {}

    @PostMapping
    @RateLimit(limit = 20, windowSeconds = 60)
    public WithdrawalService.WithdrawalDto request(AuthUser user, @RequestBody WithdrawRequest body) {
        return withdrawals.request(user.id(), body.inventoryItemId());
    }

    @GetMapping
    public List<WithdrawalService.WithdrawalDto> list(AuthUser user) {
        return withdrawals.list(user.id());
    }

    @PostMapping("/{id}/cancel")
    public WithdrawalService.WithdrawalDto cancel(AuthUser user, @PathVariable UUID id) {
        return withdrawals.cancelByUser(user.id(), id);
    }
}
