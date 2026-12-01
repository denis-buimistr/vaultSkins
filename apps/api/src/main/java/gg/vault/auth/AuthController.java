package gg.vault.auth;

import gg.vault.audit.AuditService;
import gg.vault.common.ApiException;
import gg.vault.common.AuthUser;
import gg.vault.common.Crypto;
import gg.vault.common.RateLimit;
import gg.vault.common.VaultProperties;
import gg.vault.common.WebConfig;
import gg.vault.user.User;
import gg.vault.user.UserService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import java.io.IOException;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.session.FindByIndexNameSessionRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/auth")
@RequiredArgsConstructor
public class AuthController {

    private static final String STATE_ATTR = "vault.steam.state";
    private static final String REDIRECT_ATTR = "vault.steam.redirect";

    private final SteamOpenIdService steam;
    private final UserService users;
    private final AuditService audit;
    private final VaultProperties props;
    private final SecurityContextRepository contextRepository = new HttpSessionSecurityContextRepository();

    public record SessionDto(boolean authenticated, UserService.MeDto user, boolean devLoginEnabled) {}

    public record DevLoginRequest(String role) {}

    /** Always 200 — lets the SPA bootstrap and receive the CSRF cookie. */
    @GetMapping("/session")
    public SessionDto session() {
        AuthUser u = WebConfig.currentUserOrNull();
        return new SessionDto(u != null, u != null ? users.me(u.id()) : null, props.allowDevLogin());
    }

    @GetMapping("/steam/login")
    @RateLimit(limit = 20, windowSeconds = 60)
    public void login(@RequestParam(required = false) String redirect, HttpServletRequest req, HttpServletResponse res) throws IOException {
        String state = Crypto.randomToken(24);
        HttpSession session = req.getSession(true);
        session.setAttribute(STATE_ATTR, state);
        session.setAttribute(REDIRECT_ATTR, safeRedirect(redirect));
        res.sendRedirect(steam.buildLoginUrl(returnTo(state), props.webUrl()));
    }

    @GetMapping("/steam/callback")
    @RateLimit(limit = 20, windowSeconds = 60)
    public void callback(@RequestParam Map<String, String> params, HttpServletRequest req, HttpServletResponse res) throws IOException {
        HttpSession session = req.getSession(false);
        String expectedState = session == null ? null : (String) session.getAttribute(STATE_ATTR);
        String redirect = session == null ? "/" : (String) session.getAttribute(REDIRECT_ATTR);
        String state = params.get("state");
        if (expectedState == null || state == null || !Crypto.constantTimeEquals(expectedState, state)) {
            res.sendRedirect(props.webUrl() + "/?auth_error=state");
            return;
        }
        session.removeAttribute(STATE_ATTR);
        var steamId = steam.verify(params, returnTo(state));
        if (steamId.isEmpty()) {
            res.sendRedirect(props.webUrl() + "/?auth_error=steam");
            return;
        }
        User user = users.upsertFromSteam(steamId.get(), WebConfig.clientIp(req));
        if (user.isBanned()) {
            res.sendRedirect(props.webUrl() + "/?auth_error=banned");
            return;
        }
        signIn(user, req, res);
        audit.log(user.getId(), "auth.login", "user", user.getId().toString(), Map.of("method", "steam"), WebConfig.clientIp(req));
        res.sendRedirect(props.webUrl() + (redirect == null ? "/" : redirect));
    }

    /** Local development only (vault.allow-dev-login). Creates a fake Steam account. */
    @PostMapping("/dev-login")
    public SessionDto devLogin(@RequestBody(required = false) DevLoginRequest body, HttpServletRequest req, HttpServletResponse res) {
        if (!props.allowDevLogin()) throw ApiException.notFound("Endpoint");
        boolean admin = body != null && "admin".equalsIgnoreCase(body.role());
        User user = admin
                ? users.upsertDevUser("76561190000000001", "Dev Admin", AuthUser.Role.ADMIN, WebConfig.clientIp(req))
                : users.upsertDevUser("76561190000000002", "Dev Player", AuthUser.Role.USER, WebConfig.clientIp(req));
        signIn(user, req, res);
        return new SessionDto(true, users.me(user.getId()), true);
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(HttpServletRequest req) {
        HttpSession session = req.getSession(false);
        if (session != null) session.invalidate();
        SecurityContextHolder.clearContext();
        return ResponseEntity.status(HttpStatus.NO_CONTENT).build();
    }

    private void signIn(User user, HttpServletRequest req, HttpServletResponse res) {
        req.getSession(true);
        req.changeSessionId(); // session fixation protection
        AuthUser principal = user.toAuthUser();
        var auth = new UsernamePasswordAuthenticationToken(principal, null, List.of(new SimpleGrantedAuthority("ROLE_" + principal.role().name())));
        SecurityContext ctx = SecurityContextHolder.createEmptyContext();
        ctx.setAuthentication(auth);
        SecurityContextHolder.setContext(ctx);
        contextRepository.saveContext(ctx, req, res);
        // index by principal name so admin actions (ban) can revoke all sessions of a user
        req.getSession().setAttribute(FindByIndexNameSessionRepository.PRINCIPAL_NAME_INDEX_NAME, user.getId().toString());
    }

    private String returnTo(String state) {
        return props.webUrl() + "/api/auth/steam/callback?state=" + URLEncoder.encode(state, StandardCharsets.UTF_8);
    }

    /** Only same-site relative paths, to prevent open redirects. */
    static String safeRedirect(String redirect) {
        if (redirect == null || !redirect.startsWith("/") || redirect.startsWith("//") || redirect.contains("\\") || redirect.length() > 200) return "/";
        return redirect;
    }
}
