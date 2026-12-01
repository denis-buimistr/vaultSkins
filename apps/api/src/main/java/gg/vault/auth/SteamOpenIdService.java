package gg.vault.auth;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;

/**
 * "Sign in through Steam" — OpenID 2.0 relying party (https://steamcommunity.com/dev).
 * Steam is the OpenID provider at https://steamcommunity.com/openid; the only identity
 * returned is the 64-bit SteamID inside claimed_id.
 */
@Slf4j
@Service
public class SteamOpenIdService {

    static final String ENDPOINT = "https://steamcommunity.com/openid/login";
    static final String NS = "http://specs.openid.net/auth/2.0";
    static final String IDENTIFIER_SELECT = "http://specs.openid.net/auth/2.0/identifier_select";
    static final Pattern CLAIMED_ID = Pattern.compile("^https://steamcommunity\\.com/openid/id/(7656119\\d{10})$");

    private final RestClient http;
    private final StringRedisTemplate redis;

    public SteamOpenIdService(StringRedisTemplate redis) {
        this.redis = redis;
        SimpleClientHttpRequestFactory f = new SimpleClientHttpRequestFactory();
        f.setConnectTimeout(Duration.ofSeconds(5));
        f.setReadTimeout(Duration.ofSeconds(10));
        this.http = RestClient.builder().requestFactory(f).build();
    }

    public String buildLoginUrl(String returnTo, String realm) {
        Map<String, String> p = new LinkedHashMap<>();
        p.put("openid.ns", NS);
        p.put("openid.mode", "checkid_setup");
        p.put("openid.return_to", returnTo);
        p.put("openid.realm", realm);
        p.put("openid.identity", IDENTIFIER_SELECT);
        p.put("openid.claimed_id", IDENTIFIER_SELECT);
        return ENDPOINT + "?" + p.entrySet().stream()
                .map(e -> e.getKey() + "=" + URLEncoder.encode(e.getValue(), StandardCharsets.UTF_8))
                .collect(Collectors.joining("&"));
    }

    /**
     * Verifies a positive assertion and returns the SteamID64.
     * Checks: mode, provider endpoint, return_to binding, claimed_id format, nonce replay,
     * and finally asks Steam to confirm the signature (check_authentication).
     */
    public Optional<String> verify(Map<String, String> params, String expectedReturnTo) {
        if (!"id_res".equals(params.get("openid.mode"))) return fail("mode is not id_res");
        if (!ENDPOINT.equals(params.get("openid.op_endpoint"))) return fail("unexpected op_endpoint");
        if (!expectedReturnTo.equals(params.get("openid.return_to"))) return fail("return_to mismatch");
        String claimed = params.get("openid.claimed_id");
        if (claimed == null || !claimed.equals(params.get("openid.identity"))) return fail("claimed_id/identity mismatch");
        Matcher m = CLAIMED_ID.matcher(claimed);
        if (!m.matches()) return fail("claimed_id format");
        String signed = params.getOrDefault("openid.signed", "");
        for (String required : new String[] {"op_endpoint", "claimed_id", "identity", "return_to", "response_nonce", "assoc_handle"}) {
            if (!(("," + signed + ",").contains("," + required + ","))) return fail("field not signed: " + required);
        }
        String nonce = params.get("openid.response_nonce");
        if (nonce == null) return fail("missing nonce");
        Boolean fresh = redis.opsForValue().setIfAbsent("vault:openid:nonce:" + nonce, "1", Duration.ofHours(2));
        if (!Boolean.TRUE.equals(fresh)) return fail("nonce replay");

        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        params.forEach((k, v) -> {
            if (k.startsWith("openid.")) form.add(k, v);
        });
        form.set("openid.mode", "check_authentication");
        try {
            String body = http.post().uri(ENDPOINT).contentType(MediaType.APPLICATION_FORM_URLENCODED).body(form).retrieve().body(String.class);
            if (body == null || !body.lines().anyMatch(l -> l.trim().equals("is_valid:true"))) return fail("Steam rejected assertion");
        } catch (Exception e) {
            log.warn("Steam check_authentication failed: {}", e.getMessage());
            return Optional.empty();
        }
        return Optional.of(m.group(1));
    }

    private Optional<String> fail(String reason) {
        log.info("Steam OpenID verification failed: {}", reason);
        return Optional.empty();
    }
}
