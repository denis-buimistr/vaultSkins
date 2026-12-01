package gg.vault.user;

import gg.vault.common.AuthUser;
import gg.vault.common.RateLimit;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/me")
@RequiredArgsConstructor
public class ProfileController {

    private final UserService users;

    @GetMapping
    public UserService.MeDto me(AuthUser user) {
        return users.me(user.id());
    }

    @PatchMapping("/settings")
    @RateLimit(limit = 20, windowSeconds = 60)
    public UserService.MeDto settings(AuthUser user, @RequestBody UserService.SettingsUpdate body) {
        return users.updateSettings(user.id(), body);
    }
}
