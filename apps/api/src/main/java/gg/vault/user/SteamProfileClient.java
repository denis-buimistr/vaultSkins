package gg.vault.user;

import gg.vault.common.VaultProperties;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

/**
 * Fetches public profile data (nickname, avatar).
 * - With STEAM_API_KEY: official ISteamUser/GetPlayerSummaries/v2.
 * - Without a key: public community XML profile (best effort, may be rate limited).
 */
@Slf4j
@Component
public class SteamProfileClient {

    public record SteamProfile(String nickname, String avatarUrl) {}

    private static final Pattern XML_NAME = Pattern.compile("<steamID><!\\[CDATA\\[(.*?)]]></steamID>", Pattern.DOTALL);
    private static final Pattern XML_AVATAR = Pattern.compile("<avatarFull><!\\[CDATA\\[(.*?)]]></avatarFull>", Pattern.DOTALL);

    private final VaultProperties props;
    private final RestClient http;

    public SteamProfileClient(VaultProperties props) {
        this.props = props;
        SimpleClientHttpRequestFactory f = new SimpleClientHttpRequestFactory();
        f.setConnectTimeout(Duration.ofSeconds(5));
        f.setReadTimeout(Duration.ofSeconds(8));
        this.http = RestClient.builder().requestFactory(f).defaultHeader("User-Agent", "vault-api/1.0").build();
    }

    public Optional<SteamProfile> fetch(String steamId) {
        try {
            return props.steam().hasApiKey() ? fetchViaWebApi(steamId) : fetchViaXml(steamId);
        } catch (Exception e) {
            log.warn("Steam profile fetch failed for {}: {}", steamId, e.getMessage());
            return Optional.empty();
        }
    }

    @SuppressWarnings("unchecked")
    private Optional<SteamProfile> fetchViaWebApi(String steamId) {
        Map<String, Object> body = http.get()
                .uri("https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/?key={key}&steamids={id}", props.steam().apiKey(), steamId)
                .retrieve()
                .body(Map.class);
        if (body == null) return Optional.empty();
        Map<String, Object> response = (Map<String, Object>) body.get("response");
        List<Map<String, Object>> players = response == null ? List.of() : (List<Map<String, Object>>) response.get("players");
        if (players == null || players.isEmpty()) return Optional.empty();
        Map<String, Object> p = players.getFirst();
        return Optional.of(new SteamProfile((String) p.get("personaname"), (String) p.get("avatarfull")));
    }

    private Optional<SteamProfile> fetchViaXml(String steamId) {
        String xml = http.get().uri("https://steamcommunity.com/profiles/{id}/?xml=1", steamId).retrieve().body(String.class);
        if (xml == null) return Optional.empty();
        Matcher name = XML_NAME.matcher(xml);
        Matcher avatar = XML_AVATAR.matcher(xml);
        if (!name.find()) return Optional.empty();
        return Optional.of(new SteamProfile(name.group(1).trim(), avatar.find() ? avatar.group(1).trim() : null));
    }
}
