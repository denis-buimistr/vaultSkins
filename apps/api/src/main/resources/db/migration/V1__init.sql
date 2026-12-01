-- ───────────────────────── users ─────────────────────────
CREATE TABLE users (
    id                        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    steam_id                  TEXT        NOT NULL UNIQUE,
    nickname                  TEXT        NOT NULL,
    avatar_url                TEXT,
    role                      TEXT        NOT NULL DEFAULT 'USER',
    locale                    TEXT        NOT NULL DEFAULT 'en',
    trade_url                 TEXT,
    age_confirmed_at          TIMESTAMPTZ,
    banned_at                 TIMESTAMPTZ,
    ban_reason                TEXT,
    self_excluded_until       TIMESTAMPTZ,
    daily_deposit_limit_cents BIGINT,
    last_login_at             TIMESTAMPTZ,
    last_ip                   TEXT,
    created_at                TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ───────────────────────── ledger (double entry) ─────────────────────────
CREATE TABLE wallets (
    user_id       UUID PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    balance_cents BIGINT      NOT NULL DEFAULT 0 CHECK (balance_cents >= 0),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE ledger_transactions (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    kind            TEXT        NOT NULL,
    user_id         UUID REFERENCES users (id),
    idempotency_key TEXT UNIQUE,
    meta            JSONB,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ledger_tx_user_idx ON ledger_transactions (user_id, created_at DESC);

CREATE TABLE ledger_entries (
    id                  BIGSERIAL PRIMARY KEY,
    transaction_id      UUID        NOT NULL REFERENCES ledger_transactions (id),
    account             TEXT        NOT NULL,
    amount_cents        BIGINT      NOT NULL,
    balance_after_cents BIGINT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ledger_entries_account_idx ON ledger_entries (account, id DESC);
CREATE INDEX ledger_entries_tx_idx ON ledger_entries (transaction_id);

-- ───────────────────────── catalog ─────────────────────────
CREATE TABLE items (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    market_hash_name TEXT        NOT NULL UNIQUE,
    name             TEXT        NOT NULL,
    weapon           TEXT,
    skin             TEXT,
    wear             TEXT,
    stat_trak        BOOLEAN     NOT NULL DEFAULT false,
    rarity           TEXT        NOT NULL,
    image_url        TEXT        NOT NULL,
    price_cents      INTEGER     NOT NULL CHECK (price_cents > 0),
    price_source     TEXT        NOT NULL DEFAULT 'snapshot',
    price_updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX items_price_idx ON items (price_cents);
CREATE INDEX items_name_idx ON items (lower(name));

CREATE TABLE item_price_history (
    id          BIGSERIAL PRIMARY KEY,
    item_id     UUID        NOT NULL REFERENCES items (id) ON DELETE CASCADE,
    price_cents INTEGER     NOT NULL,
    source      TEXT        NOT NULL,
    observed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX item_price_history_item_idx ON item_price_history (item_id, observed_at DESC);

CREATE TABLE cases (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug               TEXT        NOT NULL UNIQUE,
    name               TEXT        NOT NULL,
    description        TEXT,
    category           TEXT        NOT NULL,
    image_url          TEXT        NOT NULL,
    badge              TEXT,
    status             TEXT        NOT NULL DEFAULT 'ACTIVE',
    sort_order         INTEGER     NOT NULL DEFAULT 0,
    current_version_id UUID,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Immutable after insert: changing contents, odds or price creates a new version.
CREATE TABLE case_versions (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    case_id        UUID             NOT NULL REFERENCES cases (id) ON DELETE CASCADE,
    version        INTEGER          NOT NULL,
    price_cents    INTEGER          NOT NULL CHECK (price_cents > 0),
    total_weight   INTEGER          NOT NULL CHECK (total_weight > 0),
    rtp_at_publish DOUBLE PRECISION NOT NULL,
    notes          TEXT,
    created_by     UUID REFERENCES users (id),
    published_at   TIMESTAMPTZ      NOT NULL DEFAULT now(),
    UNIQUE (case_id, version)
);
ALTER TABLE cases ADD CONSTRAINT cases_current_version_fk FOREIGN KEY (current_version_id) REFERENCES case_versions (id);

CREATE TABLE case_version_items (
    case_version_id UUID    NOT NULL REFERENCES case_versions (id) ON DELETE CASCADE,
    item_id         UUID    NOT NULL REFERENCES items (id),
    weight          INTEGER NOT NULL CHECK (weight > 0),
    position        INTEGER NOT NULL,
    PRIMARY KEY (case_version_id, item_id)
);

-- ───────────────────────── provably fair ─────────────────────────
CREATE TABLE fairness_seeds (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id          UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    server_seed_enc  TEXT        NOT NULL,
    server_seed_hash TEXT        NOT NULL,
    client_seed      TEXT        NOT NULL,
    nonce            INTEGER     NOT NULL DEFAULT 0,
    active           BOOLEAN     NOT NULL DEFAULT true,
    revealed_at      TIMESTAMPTZ,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX fairness_seeds_user_idx ON fairness_seeds (user_id, created_at DESC);
CREATE UNIQUE INDEX fairness_seeds_active_uq ON fairness_seeds (user_id) WHERE active;

-- ───────────────────────── inventory & games ─────────────────────────
CREATE TABLE inventory_items (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id              UUID        NOT NULL REFERENCES users (id),
    item_id              UUID        NOT NULL REFERENCES items (id),
    status               TEXT        NOT NULL DEFAULT 'OWNED',
    source               TEXT        NOT NULL,
    source_ref           UUID,
    acquired_price_cents INTEGER     NOT NULL,
    sold_price_cents     INTEGER,
    created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX inventory_user_status_idx ON inventory_items (user_id, status, created_at DESC);

CREATE TABLE openings (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id          UUID             NOT NULL REFERENCES users (id),
    case_id          UUID             NOT NULL REFERENCES cases (id),
    case_version_id  UUID             NOT NULL REFERENCES case_versions (id),
    seed_id          UUID             NOT NULL REFERENCES fairness_seeds (id),
    nonce            INTEGER          NOT NULL,
    roll             DOUBLE PRECISION NOT NULL,
    ticket           INTEGER          NOT NULL,
    item_id          UUID             NOT NULL REFERENCES items (id),
    price_cents      INTEGER          NOT NULL,
    item_price_cents INTEGER          NOT NULL,
    created_at       TIMESTAMPTZ      NOT NULL DEFAULT now()
);
CREATE INDEX openings_user_idx ON openings (user_id, created_at DESC);
CREATE INDEX openings_created_idx ON openings (created_at DESC);

CREATE TABLE upgrades (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id             UUID             NOT NULL REFERENCES users (id),
    seed_id             UUID             NOT NULL REFERENCES fairness_seeds (id),
    nonce               INTEGER          NOT NULL,
    roll                DOUBLE PRECISION NOT NULL,
    chance              DOUBLE PRECISION NOT NULL,
    stake_cents         INTEGER          NOT NULL,
    balance_stake_cents INTEGER          NOT NULL DEFAULT 0,
    input_inventory_ids TEXT             NOT NULL,
    target_item_id      UUID             NOT NULL REFERENCES items (id),
    target_price_cents  INTEGER          NOT NULL,
    win                 BOOLEAN          NOT NULL,
    created_at          TIMESTAMPTZ      NOT NULL DEFAULT now()
);
CREATE INDEX upgrades_user_idx ON upgrades (user_id, created_at DESC);

-- ───────────────────────── payments ─────────────────────────
CREATE TABLE promo_codes (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code         TEXT        NOT NULL UNIQUE,
    kind         TEXT        NOT NULL,
    percent      INTEGER     NOT NULL DEFAULT 0,
    amount_cents INTEGER     NOT NULL DEFAULT 0,
    max_uses     INTEGER,
    uses         INTEGER     NOT NULL DEFAULT 0,
    expires_at   TIMESTAMPTZ,
    active       BOOLEAN     NOT NULL DEFAULT true,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE promo_redemptions (
    promo_id   UUID        NOT NULL REFERENCES promo_codes (id),
    user_id    UUID        NOT NULL REFERENCES users (id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (promo_id, user_id)
);

CREATE TABLE deposits (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id      UUID        NOT NULL REFERENCES users (id),
    provider     TEXT        NOT NULL,
    method       TEXT        NOT NULL DEFAULT 'card',
    external_id  TEXT,
    amount_cents INTEGER     NOT NULL CHECK (amount_cents > 0),
    bonus_cents  INTEGER     NOT NULL DEFAULT 0,
    promo_id     UUID REFERENCES promo_codes (id),
    status       TEXT        NOT NULL DEFAULT 'PENDING',
    checkout_url TEXT,
    completed_at TIMESTAMPTZ,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (provider, external_id)
);
CREATE INDEX deposits_user_idx ON deposits (user_id, created_at DESC);
CREATE INDEX deposits_status_idx ON deposits (status, created_at DESC);

CREATE TABLE withdrawals (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id           UUID        NOT NULL REFERENCES users (id),
    inventory_item_id UUID        NOT NULL UNIQUE REFERENCES inventory_items (id),
    item_id           UUID        NOT NULL REFERENCES items (id),
    price_cents       INTEGER     NOT NULL,
    provider          TEXT        NOT NULL,
    external_id       TEXT,
    trade_url         TEXT        NOT NULL,
    status            TEXT        NOT NULL DEFAULT 'REQUESTED',
    failure_reason    TEXT,
    next_action_at    TIMESTAMPTZ,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX withdrawals_user_idx ON withdrawals (user_id, created_at DESC);
CREATE INDEX withdrawals_due_idx ON withdrawals (status, next_action_at);

CREATE TABLE withdrawal_events (
    id            BIGSERIAL PRIMARY KEY,
    withdrawal_id UUID        NOT NULL REFERENCES withdrawals (id) ON DELETE CASCADE,
    from_status   TEXT,
    to_status     TEXT        NOT NULL,
    note          TEXT,
    actor_user_id UUID,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX withdrawal_events_wd_idx ON withdrawal_events (withdrawal_id);

-- ───────────────────────── audit ─────────────────────────
CREATE TABLE audit_log (
    id            BIGSERIAL PRIMARY KEY,
    actor_user_id UUID,
    action        TEXT        NOT NULL,
    entity_type   TEXT        NOT NULL,
    entity_id     TEXT,
    data          JSONB,
    ip            TEXT,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX audit_log_created_idx ON audit_log (created_at DESC);
CREATE INDEX audit_log_entity_idx ON audit_log (entity_type, entity_id);
