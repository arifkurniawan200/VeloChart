-- VeloChart Production Database Schema (PostgreSQL 16 + TimescaleDB)
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS timescaledb;

-- 1. Plans & Dynamic Feature Catalog
CREATE TABLE IF NOT EXISTS plans (
  id           TEXT PRIMARY KEY,              -- 'free', 'pro', 'elite'
  name         TEXT NOT NULL,
  price_usd    NUMERIC(10,2) NOT NULL DEFAULT 0,
  price_idr    INTEGER NOT NULL DEFAULT 0,
  is_public    BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order   INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS features (
  feature_key  TEXT PRIMARY KEY,              -- e.g. 'max_indicators_per_chart'
  label        TEXT NOT NULL,
  value_type   TEXT NOT NULL CHECK (value_type IN ('boolean', 'integer', 'enum')),
  description  TEXT
);

CREATE TABLE IF NOT EXISTS plan_features (
  plan_id      TEXT NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
  feature_key  TEXT NOT NULL REFERENCES features(feature_key) ON DELETE CASCADE,
  value_json   JSONB NOT NULL,                -- e.g. {"v": -1} or {"v": true} or {"v": "1m"}
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (plan_id, feature_key)
);

-- 2. Users, Paid Subscriptions & Free VIP (Comped) Grants
CREATE TABLE IF NOT EXISTS users (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email        TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  role         TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS subscriptions (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan_id        TEXT NOT NULL REFERENCES plans(id),
  grant_type     TEXT NOT NULL CHECK (grant_type IN ('paid', 'comped', 'trial')),
  status         TEXT NOT NULL CHECK (status IN ('active', 'past_due', 'canceled', 'expired')),
  provider       TEXT,                        -- 'midtrans', 'xendit', 'stripe', 'admin_grant'
  provider_ref   TEXT,
  starts_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at     TIMESTAMPTZ,                 -- NULL = lifetime comped/active
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_subscriptions_user_status
  ON subscriptions (user_id, status, grant_type);

-- 3. Per-User Granular Overrides (Upgrade OR Restriction)
CREATE TABLE IF NOT EXISTS user_entitlement_overrides (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  feature_key  TEXT NOT NULL REFERENCES features(feature_key) ON DELETE CASCADE,
  value_json   JSONB NOT NULL,
  reason       TEXT NOT NULL,
  granted_by   UUID REFERENCES users(id),
  expires_at   TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, feature_key)
);

-- 4. Promo Codes & Personal Discounts
CREATE TABLE IF NOT EXISTS promo_codes (
  code                   TEXT PRIMARY KEY,
  discount_type          TEXT NOT NULL CHECK (discount_type IN ('percent', 'fixed_usd', 'fixed_idr')),
  discount_value         NUMERIC(10,2) NOT NULL,
  max_redemptions        INTEGER,
  redeemed_count         INTEGER NOT NULL DEFAULT 0,
  target_plan_id         TEXT REFERENCES plans(id),
  affiliate_name         TEXT,
  affiliate_email        TEXT,
  commission_pct         NUMERIC(5,2) NOT NULL DEFAULT 0,
  attributed_revenue_usd NUMERIC(12,2) NOT NULL DEFAULT 0,
  expires_at             TIMESTAMPTZ,
  is_active              BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS user_discounts (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  discount_type   TEXT NOT NULL CHECK (discount_type IN ('percent', 'fixed_usd', 'fixed_idr')),
  discount_value  NUMERIC(10,2) NOT NULL,
  reason          TEXT,
  expires_at      TIMESTAMPTZ,
  is_active       BOOLEAN NOT NULL DEFAULT TRUE
);

-- 5. Immutable Admin Audit Log
CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id           BIGSERIAL PRIMARY KEY,
  admin_id     UUID REFERENCES users(id),
  action       TEXT NOT NULL,                 -- 'PLAN_FEATURE_UPDATED', 'VIP_GRANTED', etc.
  target_type  TEXT NOT NULL,                 -- 'plan', 'user', 'promo'
  target_id    TEXT NOT NULL,
  before_json  JSONB,
  after_json   JSONB,
  reason       TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at
  ON admin_audit_logs (created_at DESC);

-- 6. User Workspaces, Drawings & Alerts
CREATE TABLE IF NOT EXISTS workspaces (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name         TEXT NOT NULL,
  layout_json  JSONB NOT NULL,
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS alerts (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  symbol       TEXT NOT NULL,
  timeframe    TEXT NOT NULL,
  condition    JSONB NOT NULL,                -- {"type":"price_above","value":98500}
  channels     JSONB NOT NULL,                -- ["desktop","telegram","webhook"]
  webhook_url  TEXT,
  is_active    BOOLEAN NOT NULL DEFAULT TRUE,
  triggered_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_alerts_active_symbol
  ON alerts (symbol, is_active) WHERE is_active = TRUE;

-- 7. Time-Series Market Candles (TimescaleDB Hypertable + Continuous Aggregates)
CREATE TABLE IF NOT EXISTS ohlcv_candles (
  time         TIMESTAMPTZ NOT NULL,
  symbol       TEXT NOT NULL,
  market       TEXT NOT NULL,
  open         DOUBLE PRECISION NOT NULL,
  high         DOUBLE PRECISION NOT NULL,
  low          DOUBLE PRECISION NOT NULL,
  close        DOUBLE PRECISION NOT NULL,
  volume       DOUBLE PRECISION NOT NULL,
  PRIMARY KEY (symbol, time)
);

SELECT create_hypertable('ohlcv_candles', 'time', if_not_exists => TRUE);

CREATE MATERIALIZED VIEW IF NOT EXISTS ohlcv_candles_5m
WITH (timescaledb.continuous) AS
SELECT
  time_bucket('5 minutes', time) AS bucket,
  symbol,
  market,
  FIRST(open, time) AS open,
  MAX(high) AS high,
  MIN(low) AS low,
  LAST(close, time) AS close,
  SUM(volume) AS volume
FROM ohlcv_candles
GROUP BY bucket, symbol, market
WITH NO DATA;

CREATE MATERIALIZED VIEW IF NOT EXISTS ohlcv_candles_15m
WITH (timescaledb.continuous) AS
SELECT
  time_bucket('15 minutes', time) AS bucket,
  symbol,
  market,
  FIRST(open, time) AS open,
  MAX(high) AS high,
  MIN(low) AS low,
  LAST(close, time) AS close,
  SUM(volume) AS volume
FROM ohlcv_candles
GROUP BY bucket, symbol, market
WITH NO DATA;

CREATE MATERIALIZED VIEW IF NOT EXISTS ohlcv_candles_1h
WITH (timescaledb.continuous) AS
SELECT
  time_bucket('1 hour', time) AS bucket,
  symbol,
  market,
  FIRST(open, time) AS open,
  MAX(high) AS high,
  MIN(low) AS low,
  LAST(close, time) AS close,
  SUM(volume) AS volume
FROM ohlcv_candles
GROUP BY bucket, symbol, market
WITH NO DATA;

CREATE MATERIALIZED VIEW IF NOT EXISTS ohlcv_candles_1d
WITH (timescaledb.continuous) AS
SELECT
  time_bucket('1 day', time) AS bucket,
  symbol,
  market,
  FIRST(open, time) AS open,
  MAX(high) AS high,
  MIN(low) AS low,
  LAST(close, time) AS close,
  SUM(volume) AS volume
FROM ohlcv_candles
GROUP BY bucket, symbol, market
WITH NO DATA;
