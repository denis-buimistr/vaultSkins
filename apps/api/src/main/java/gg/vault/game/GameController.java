package gg.vault.game;

import gg.vault.common.AuthUser;
import gg.vault.common.RateLimit;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.time.Instant;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/games")
@RequiredArgsConstructor
public class GameController {

    private final GameService games;

    public record OpenRequest(@Min(1) @Max(10) int count) {}

    @PostMapping("/cases/{slug}/open")
    @RateLimit(limit = 60, windowSeconds = 60, key = "games")
    public GameService.OpenResponse open(AuthUser user, @PathVariable String slug, @Valid @RequestBody OpenRequest body) {
        return games.openCase(user.id(), slug, body.count());
    }

    @PostMapping("/upgrade")
    @RateLimit(limit = 60, windowSeconds = 60, key = "games")
    public GameService.UpgradeResponse upgrade(AuthUser user, @RequestBody GameService.UpgradeRequest body) {
        return games.upgrade(user.id(), body);
    }

    @GetMapping("/openings")
    public GameService.HistoryPage<GameService.OpeningHistoryDto> openings(AuthUser user, @RequestParam(required = false) String cursor) {
        return games.openingHistory(user.id(), cursor == null ? null : Instant.parse(cursor));
    }

    @GetMapping("/upgrades")
    public GameService.HistoryPage<GameService.UpgradeHistoryDto> upgrades(AuthUser user, @RequestParam(required = false) String cursor) {
        return games.upgradeHistory(user.id(), cursor == null ? null : Instant.parse(cursor));
    }
}
