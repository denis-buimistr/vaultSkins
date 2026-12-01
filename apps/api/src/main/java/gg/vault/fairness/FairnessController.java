package gg.vault.fairness;

import gg.vault.common.AuthUser;
import gg.vault.common.RateLimit;
import jakarta.validation.constraints.Size;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/fairness")
@RequiredArgsConstructor
public class FairnessController {

    private final FairnessService fairness;

    public record RotateRequest(@Size(max = 64) String clientSeed) {}

    @GetMapping
    public FairnessService.SeedState state(AuthUser user) {
        return fairness.state(user.id());
    }

    @PostMapping("/rotate")
    @RateLimit(limit = 10, windowSeconds = 60)
    public FairnessService.SeedState rotate(AuthUser user, @RequestBody RotateRequest body) {
        return fairness.rotate(user.id(), body.clientSeed());
    }

    @GetMapping("/history")
    public List<FairnessService.RevealedSeed> history(AuthUser user) {
        return fairness.history(user.id(), 20);
    }
}
