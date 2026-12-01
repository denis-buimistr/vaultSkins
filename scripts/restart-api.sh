#!/usr/bin/env bash
# Dev helper: (re)starts the API in the background and waits until it is up. Log: $API_LOG (default .run/api.log)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
LOG="${API_LOG:-$ROOT/.run/api.log}"
mkdir -p "$(dirname "$LOG")"
pkill -f 'gg.vault.VaultApiApplication' 2>/dev/null || true
pkill -f 'bootRun' 2>/dev/null || true
sleep 1
cd "$ROOT/apps/api"
SPRING_PROFILES_ACTIVE="${SPRING_PROFILES_ACTIVE:-dev}" nohup ./gradlew bootRun -q > "$LOG" 2>&1 &
for _ in $(seq 1 180); do
  if grep -q -E "Started VaultApiApplication" "$LOG" 2>/dev/null; then echo "API started (log: $LOG)"; exit 0; fi
  if grep -q -E "APPLICATION FAILED|BUILD FAILED|Application run failed|error:" "$LOG" 2>/dev/null; then echo "API failed to start:"; grep -E "ERROR|error:|Caused by|Description:" -A3 "$LOG" | head -40; exit 1; fi
  sleep 1
done
echo "Timed out waiting for API"; exit 1
