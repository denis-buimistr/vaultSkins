#!/usr/bin/env bash
# Shares the running local stack (web :3000 + API :8080) on a public Cloudflare URL.
#   ./scripts/share.sh            → quick tunnel (random https://*.trycloudflare.com, no account needed)
#   TUNNEL_TOKEN=... ./scripts/share.sh  → your named tunnel (stable hostname configured in Cloudflare Zero Trust)
# Dev login is disabled while sharing: visitors sign in through Steam.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
RUN="$ROOT/.run"
mkdir -p "$RUN"

pkill -f "scripts/dev-proxy.mjs" 2>/dev/null || true
pkill -f "cloudflared tunnel" 2>/dev/null || true
nohup node "$ROOT/scripts/dev-proxy.mjs" > "$RUN/proxy.log" 2>&1 &

if [ -n "${TUNNEL_TOKEN:-}" ]; then
  nohup cloudflared tunnel --no-autoupdate run --token "$TUNNEL_TOKEN" > "$RUN/tunnel.log" 2>&1 &
  URL="${PUBLIC_URL:?Set PUBLIC_URL to the hostname of your named tunnel, e.g. https://vault.example.com}"
else
  nohup cloudflared tunnel --no-autoupdate --url http://localhost:8088 > "$RUN/tunnel.log" 2>&1 &
  URL=""
  for _ in $(seq 1 60); do
    URL=$(grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' "$RUN/tunnel.log" | head -1 || true)
    [ -n "$URL" ] && break
    sleep 1
  done
  [ -n "$URL" ] || { echo "Tunnel did not start, see $RUN/tunnel.log"; exit 1; }
fi
echo "$URL" > "$RUN/public-url"

# Restart the API so Steam OpenID returns to the public URL and WebSocket origins accept it.
WEB_URL="$URL" \
CORS_ORIGINS="http://localhost:3000,http://localhost:8088,https://*.trycloudflare.com,$URL" \
ALLOW_DEV_LOGIN=false \
COOKIE_SECURE=true \
"$ROOT/scripts/restart-api.sh"

echo ""
echo "Shared at: $URL"
echo "Stop sharing: pkill -f 'cloudflared tunnel'; pkill -f dev-proxy.mjs; ./scripts/restart-api.sh"
