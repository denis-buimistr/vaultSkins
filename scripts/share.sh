#!/usr/bin/env bash
# Shares the running local stack (web :3000 + API :8080) publicly through Cloudflare.
#
#   ./scripts/share.sh
#     → quick tunnel to this machine; if the edge Worker is deployed (infra/cloudflare, see README),
#       its ORIGIN secret is pointed at the new tunnel so the stable URL https://vault.<you>.workers.dev keeps working.
#   NO_WORKER=1 ./scripts/share.sh   → only the random https://*.trycloudflare.com link
#
# Dev login is disabled while sharing: visitors sign in through Steam.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
RUN="$ROOT/.run"
EDGE="$ROOT/infra/cloudflare"
mkdir -p "$RUN"

# Make sure the web dev server is running (independent of any editor/preview pane).
if ! curl -s -o /dev/null -m 3 http://localhost:3000/; then
  echo "Starting web dev server…"
  (cd "$ROOT" && nohup npm run dev -w @vault/web > "$RUN/web.log" 2>&1 &)
  for _ in $(seq 1 60); do curl -s -o /dev/null -m 3 http://localhost:3000/ && break; sleep 1; done
fi

pkill -f "scripts/dev-proxy.mjs" 2>/dev/null || true
pkill -f "cloudflared tunnel" 2>/dev/null || true
nohup node "$ROOT/scripts/dev-proxy.mjs" > "$RUN/proxy.log" 2>&1 &
nohup cloudflared tunnel --no-autoupdate --url http://localhost:8088 > "$RUN/tunnel.log" 2>&1 &

TUNNEL_URL=""
for _ in $(seq 1 60); do
  TUNNEL_URL=$(grep -a -oE 'https://[a-z0-9-]+\.trycloudflare\.com' "$RUN/tunnel.log" | head -1 || true)
  [ -n "$TUNNEL_URL" ] && break
  sleep 1
done
[ -n "$TUNNEL_URL" ] || { echo "Tunnel did not start, see $RUN/tunnel.log"; exit 1; }

PUBLIC_URL="$TUNNEL_URL"
if [ -z "${NO_WORKER:-}" ] && [ -f "$EDGE/.public-url" ]; then
  PUBLIC_URL="$(cat "$EDGE/.public-url")"
  echo "Pointing $PUBLIC_URL at $TUNNEL_URL …"
  (cd "$EDGE" && printf '%s' "$TUNNEL_URL" | npx wrangler secret put ORIGIN > "$RUN/worker-secret.log" 2>&1) || {
    echo "Could not update the Worker secret (see $RUN/worker-secret.log) — falling back to the tunnel URL"
    PUBLIC_URL="$TUNNEL_URL"
  }
fi
echo "$PUBLIC_URL" > "$RUN/public-url"

# Restart the API so Steam OpenID returns to the public URL and WebSocket origins accept it.
WEB_URL="$PUBLIC_URL" \
CORS_ORIGINS="http://localhost:3000,http://localhost:8088,https://*.trycloudflare.com,https://*.workers.dev,$PUBLIC_URL" \
ALLOW_DEV_LOGIN=false \
COOKIE_SECURE=true \
"$ROOT/scripts/restart-api.sh"

echo ""
echo "Shared at: $PUBLIC_URL"
[ "$PUBLIC_URL" != "$TUNNEL_URL" ] && echo "(tunnel: $TUNNEL_URL)"
echo "Stop sharing: pkill -f 'cloudflared tunnel'; pkill -f dev-proxy.mjs; ./scripts/restart-api.sh"
