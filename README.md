# Vault — CS2 case platform

Full-stack CS2 case-opening platform with **published odds, live RTP and provably fair results**.
Java / Spring Boot modular monolith + Next.js frontend.


## Features

| Area | What's there |
|---|---|
| Auth | Sign in through Steam (OpenID 2.0, server-side `check_authentication`, nonce replay protection, state binding), Redis-backed sessions, CSRF (cookie-to-header), session revocation on ban/role change |
| Catalog | 52 cases / 1 455 real CS2 skins (ByMykel CSGO-API, MIT) with Skinport market prices; immutable **case versions**; price derived from EV and target RTP |
| Games | Case opening ×1–5 with reel animation, upgrade (chance = stake ÷ target × (1 − edge), capped 80%) |
| Provably fair | HMAC-SHA256(serverSeed, clientSeed:nonce) → 52-bit roll; seed rotation & reveal; public verifier; same algorithm in Java and TypeScript, cross-checked by shared test vectors |
| Money | Double-entry ledger (every transaction sums to 0), wallet row locks, idempotency keys, reconciliation & drift check |
| Payments | `PaymentProvider` port; sandbox hosted checkout + HMAC-signed webhooks; promo codes (deposit bonus / free balance) |
| Withdrawals | State machine `REQUESTED → (MANUAL_REVIEW) → PURCHASING → SENT → PROTECTION_WINDOW → SETTLED`, `MarketplaceProvider` port (no own Steam bots), Steam Trade Protection window, refunds on failure |
| Responsible gaming | 18+ gate, daily deposit limits, self-exclusion |
| Live | STOMP WebSocket drop feed fanned out over Redis pub/sub, online counter |
| Admin | Dashboard (GGR, deposits, effective RTP, 14-day chart), case editor with live RTP & version history, users (ban, balance adjustments, roles), withdrawal review, deposits, promo codes, audit log, ledger accounts |
| Ops | Flyway migrations, Actuator health/Prometheus metrics, structured logs, rate limiting, ShedLock for scheduled jobs |
| i18n | English / Russian |

## Stack

- **API** — Java 25, Spring Boot 4.2 (Web MVC, Security, Data JPA/Hibernate 7, Session Redis, WebSocket/STOMP, Actuator), Spring Modulith, PostgreSQL 17, Redis 7, Flyway, ShedLock, Testcontainers
- **Web** — Next.js 16 (App Router), React 19, Tailwind CSS 4, next-intl, SWR, STOMP.js
- **Shared** — `packages/shared`: TypeScript fairness/economy logic used by the browser verifier

```
apps/api          Spring Boot modular monolith (gg.vault.{auth,user,catalog,fairness,game,inventory,ledger,payment,withdrawal,live,admin,audit})
apps/web          Next.js frontend + admin
packages/shared   TS fairness & economy (+ cross-language test vectors)
data/catalog.json Catalog snapshot imported on first start (tools/build-catalog.mjs)
docs/             Strategy, legal analysis, real-money track
scripts/          restart-api.sh, smoke.sh (end-to-end API check)
```

## Run locally

Requirements: Docker, JDK 25, Node 20+.

```bash
npm install
npm run infra:up            # Postgres :5544, Redis :6380
npm run build:shared
npm run dev                 # API :8080 (dev profile) + web :3000
```

Open http://localhost:3000. In the `dev` profile the header shows **Dev login / Dev admin** buttons, so you can try everything without Steam.
Promo code `WELCOME10` gives +10% on a deposit. A trade URL with token `FAILTEST` simulates a failed withdrawal.

### Share the live dev stack (Cloudflare Tunnel)

```bash
./scripts/share.sh          # public https://*.trycloudflare.com link to your running local stack
```

It starts a tiny same-origin proxy (`scripts/dev-proxy.mjs`: `/ws` → API, everything else → Next.js), opens a Cloudflare quick tunnel,
and restarts the API with `WEB_URL` set to the public URL (Steam sign-in returns there) and **dev login disabled**.
**Stable URL on workers.dev.** `infra/cloudflare` is a tiny Worker (`vault`) that proxies every request, including
WebSockets, to the current tunnel. `share.sh` updates its `ORIGIN` secret on every run, so the public URL stays
`https://vault.denisrune.workers.dev`. One-time setup: `cd infra/cloudflare && npm install && npx wrangler login && npx wrangler deploy`,
then put the printed URL into `infra/cloudflare/.public-url`. `NO_WORKER=1 ./scripts/share.sh` skips the Worker.
Quick tunnels die when the machine sleeps or the network changes — keep `nohup ./scripts/share-watch.sh > .run/watch.log 2>&1 &` running to restart sharing automatically.

### Steam sign-in

Works out of the box (OpenID needs no key). Set `STEAM_API_KEY` to fetch profiles via the official Web API instead of the public XML profile.
To make yourself admin: `ADMIN_STEAM_IDS=<your SteamID64>`.

### Configuration (env)

| Variable | Default | Notes |
|---|---|---|
| `DATABASE_URL` / `DATABASE_USER` / `DATABASE_PASSWORD` | local docker | JDBC URL |
| `REDIS_URL` | `redis://localhost:6380` | |
| `WEB_URL` | `http://localhost:3000` | Steam returns here (`/api/auth/steam/callback` is proxied to the API) |
| `CORS_ORIGINS` | `http://localhost:3000` | WebSocket allowed origins |
| `STEAM_API_KEY` | — | optional |
| `ADMIN_STEAM_IDS` | — | comma-separated SteamID64 |
| `SEED_ENCRYPTION_KEY` | zeros | **set in production** — 64 hex chars, encrypts server seeds at rest |
| `PAYMENT_WEBHOOK_SECRET` | dev value | **set in production** |
| `COOKIE_SECURE` | `false` | `true` behind HTTPS |
| `PRICE_SYNC_ENABLED` | `false` | hourly Skinport price sync |
| `API_INTERNAL_URL` (web) | `http://localhost:8080` | |
| `NEXT_PUBLIC_WS_URL` (web) | `ws://localhost:8080/ws` | |

## Tests

```bash
npm test                    # TS unit tests + Java unit & integration tests (Testcontainers)
./scripts/smoke.sh          # end-to-end against a running API
```

Integration tests cover CSRF, signed webhooks, wallet concurrency (no overdraw under parallel requests),
ledger integrity, role-based access, seed reveal + verification, and module boundaries.

## License

Proprietary. Item data © Valve, catalog data from ByMykel/CSGO-API (MIT). Not affiliated with Valve Corporation.
