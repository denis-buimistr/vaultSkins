package gg.vault;

import java.net.CookieManager;
import java.net.HttpCookie;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.Map;
import tools.jackson.databind.json.JsonMapper;

/** Minimal browser-like HTTP client for integration tests: keeps cookies and echoes the CSRF token. */
public class ApiClient {

    public record Res(int status, Map<String, Object> body, String raw) {
        @SuppressWarnings("unchecked")
        public <T> T get(String key) {
            return (T) body.get(key);
        }
    }

    private static final JsonMapper JSON = JsonMapper.builder().build();
    private final String base;
    private final CookieManager cookies = new CookieManager();
    private final HttpClient http;

    public ApiClient(int port) {
        this.base = "http://localhost:" + port;
        this.http = HttpClient.newBuilder().cookieHandler(cookies).followRedirects(HttpClient.Redirect.NEVER).build();
    }

    public Res get(String path) {
        return send(HttpRequest.newBuilder(URI.create(base + path)).GET());
    }

    public Res post(String path, Object body) {
        return write("POST", path, body, true);
    }

    public Res postWithoutCsrf(String path, Object body) {
        return write("POST", path, body, false);
    }

    public Res patch(String path, Object body) {
        return write("PATCH", path, body, true);
    }

    public Res raw(String path, String body, Map<String, String> headers) {
        var b = HttpRequest.newBuilder(URI.create(base + path)).POST(HttpRequest.BodyPublishers.ofString(body)).header("Content-Type", "application/json");
        headers.forEach(b::header);
        return send(b);
    }

    private Res write(String method, String path, Object body, boolean csrf) {
        if (csrf && xsrf() == null) get("/api/auth/session");
        var b = HttpRequest.newBuilder(URI.create(base + path))
                .method(method, HttpRequest.BodyPublishers.ofString(JSON.writeValueAsString(body == null ? Map.of() : body)))
                .header("Content-Type", "application/json");
        if (csrf) b.header("X-XSRF-TOKEN", xsrf());
        return send(b);
    }

    private String xsrf() {
        return cookies.getCookieStore().getCookies().stream().filter(c -> c.getName().equals("XSRF-TOKEN")).map(HttpCookie::getValue).findFirst().orElse(null);
    }

    @SuppressWarnings("unchecked")
    private Res send(HttpRequest.Builder b) {
        try {
            HttpResponse<String> r = http.send(b.build(), HttpResponse.BodyHandlers.ofString());
            Map<String, Object> body = Map.of();
            String raw = r.body();
            if (raw != null && raw.startsWith("{")) body = JSON.readValue(raw, Map.class);
            return new Res(r.statusCode(), body, raw);
        } catch (Exception e) {
            throw new RuntimeException(e);
        }
    }
}
