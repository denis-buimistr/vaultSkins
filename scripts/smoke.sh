#!/usr/bin/env bash
# End-to-end smoke test against a running API (dev profile: dev-login enabled, sandbox providers).
# Usage: ./scripts/smoke.sh [base_url]
set -euo pipefail
B="${1:-http://localhost:8080}/api"
JAR="$(mktemp)"
trap 'rm -f "$JAR"' EXIT
fail() { echo "FAIL: $*"; exit 1; }
c() { curl -s -b "$JAR" -c "$JAR" "$@"; }
xsrf() { awk '$6=="XSRF-TOKEN"{print $7}' "$JAR" | tail -1; }
post() { c -X POST "$B$1" -H "X-XSRF-TOKEN: $(xsrf)" -H 'Content-Type: application/json' -d "${2:-{\}}"; }
patch() { c -X PATCH "$B$1" -H "X-XSRF-TOKEN: $(xsrf)" -H 'Content-Type: application/json' -d "$2"; }
j() { python3 -I -c "import json,sys; d=json.load(sys.stdin); print($1)"; }

c "$B/auth/session" > /dev/null
[ -n "$(xsrf)" ] || fail "no XSRF cookie"
post /auth/dev-login '{"role":"user"}' | j "d['user']['nickname']" | grep -q "Dev Player" || fail "dev login"
patch /me/settings '{"confirmAge":true,"tradeUrl":"https://steamcommunity.com/tradeoffer/new/?partner=1000000002&token=AbCdEf12"}' | j "d['ageConfirmed']" | grep -q True || fail "settings"
echo "✓ login + settings"

DEP=$(post /payments/deposits '{"amountCents":10000,"method":"card"}' | j "d['id']")
post "/payments/sandbox/$DEP/complete" '{"success":true}' | j "d['status']" | grep -q succeeded || fail "deposit"
BAL0=$(c "$B/wallet" | j "d['balanceCents']")
echo "✓ deposit (balance $BAL0)"

OPEN=$(post /games/cases/starter/open '{"count":5}')
echo "$OPEN" | j "len(d['results'])" | grep -q 5 || fail "open: $OPEN"
echo "✓ opened 5 cases"

INV=$(c "$B/inventory?status=owned")
IDS=$(echo "$INV" | j "','.join(i['id'] for i in d['items'])")
FIRST=$(echo "$IDS" | cut -d, -f1)
SECOND=$(echo "$IDS" | cut -d, -f2)
THIRD=$(echo "$IDS" | cut -d, -f3)
SELL=$(post /inventory/sell "{\"ids\":[\"$FIRST\"]}"); echo "$SELL" | j "d['sold']" | grep -q 1 || fail "sell: $SELL"
echo "✓ sold 1 item"

STAKE=$(echo "$INV" | j "[i for i in d['items'] if i['id']=='$SECOND'][0]['item']['priceCents'] + 100")
TARGET=$(c "$B/items?minCents=$((STAKE * 3))&maxCents=$((STAKE * 6))&limit=1" | j "d[0]['id']")
UP=$(post /games/upgrade "{\"inventoryIds\":[\"$SECOND\"],\"balanceStakeCents\":100,\"targetItemId\":\"$TARGET\"}")
echo "$UP" | j "'win' if d['win'] else 'lose'" > /dev/null || fail "upgrade: $UP"
echo "✓ upgrade ($(echo "$UP" | j "'win' if d['win'] else 'lose'"), chance $(echo "$UP" | j "round(d['chance']*100,2)")%)"

WD=$(post /withdrawals "{\"inventoryItemId\":\"$THIRD\"}")
echo "$WD" | j "d['status']" | grep -q -E "requested|manual_review" || fail "withdraw: $WD"
echo "✓ withdrawal requested"

post /fairness/rotate '{"clientSeed":"smoke-test"}' | j "d['previous']['serverSeed']" > /dev/null || fail "rotate"
FIRST_OPEN=$(c "$B/games/openings" | j "d['items'][-1]")
echo "✓ seed rotated, history available"

c "$B/wallet/transactions" | j "len(d['items'])" > /dev/null || fail "transactions"
post /auth/logout > /dev/null
[ "$(c -o /dev/null -w '%{http_code}' "$B/me")" = "401" ] || fail "logout"
echo "✓ logout"
echo "ALL OK"
