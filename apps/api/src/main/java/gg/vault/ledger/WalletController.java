package gg.vault.ledger;

import gg.vault.common.AuthUser;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/wallet")
@RequiredArgsConstructor
public class WalletController {

    private final LedgerService ledger;

    @GetMapping
    public Map<String, Long> balance(AuthUser user) {
        return Map.of("balanceCents", ledger.balance(user.id()));
    }

    @GetMapping("/transactions")
    public LedgerService.Statement transactions(AuthUser user, @RequestParam(required = false) Long cursor) {
        return ledger.statement(user.id(), cursor, 30);
    }
}
