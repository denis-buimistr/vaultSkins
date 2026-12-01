#!/usr/bin/env bash
# Keeps the public dev URL alive: every 60 s checks it and re-runs share.sh when the quick tunnel
# has died (Mac slept, network changed, Cloudflare recycled the tunnel).
#   nohup ./scripts/share-watch.sh > .run/watch.log 2>&1 &
set -uo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
fails=0
while true; do
  URL="$(cat "$ROOT/.run/public-url" 2>/dev/null || true)"
  code=$(curl -s -o /dev/null -m 15 -w '%{http_code}' "${URL:-http://invalid}/api/auth/session" || echo 000)
  if [ "$code" = "200" ]; then
    fails=0
  else
    fails=$((fails + 1))
    echo "$(date '+%F %T') public URL returned $code (fail $fails)"
    if [ "$fails" -ge 2 ]; then
      echo "$(date '+%F %T') restarting share…"
      "$ROOT/scripts/share.sh" || echo "share.sh failed"
      fails=0
    fi
  fi
  sleep 60
done
