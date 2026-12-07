# Tech Stack & System Architecture — VeloChart

Dokumen ini merinci arsitektur teknis end-to-end agar **VeloChart** mengungguli TradingView dari sisi **kelancaran 60–120 FPS**, **dual-platform Web + Desktop**, **real-time market fan-out**, dan **dynamic feature-gating**.

---

## 1. High-Level System Architecture

```mermaid
flowchart TD
    subgraph Clients["Client Apps (Shared React 19 + TypeScript UI)"]
        WEB["Web App (PWA / Vite)"]
        DESK["Desktop App (Tauri v2 + Rust SQLite Cache)"]
    end

    subgraph WorkerLayer["Off-Main-Thread Compute"]
        WW["Web Workers + Rust/WASM"]
        CANVAS["Lightweight Charts v5 + Canvas Overlay"]
    end

    WEB --> WW
    DESK --> WW
    WW --> CANVAS

    subgraph Edge["Edge & Gateway Layer"]
        GW["API Gateway & Binary WS Multiplexer (Rust Axum)"]
    end

    WEB <-->|"WSS MessagePack / JSON"| GW
    DESK <-->|"WSS MessagePack / JSON"| GW

    subgraph CoreServices["Backend Services"]
        ENT["Entitlement & Billing Service"]
        ALERT["Stateful Alert & Webhook Worker"]
        FEED["Market Data Normalizer (Crypto / FX / IDX / US)"]
    end

    GW <--> ENT
    GW <--> FEED
    FEED -->|"Redis Pub/Sub Ticks"| ALERT
    ALERT -->|"Push / Telegram / Discord / Webhook"| Clients

    subgraph DataStores["Persistence & Cache"]
        PG["PostgreSQL + TimescaleDB"]
        RD["Redis (Entitlement Cache & Pub/Sub)"]
    end

    ENT <--> PG
    ENT <--> RD
    FEED --> PG
```

---

## 2. Frontend & Rendering Architecture (Why It Feels Faster Than TradingView)

TradingView klasik sering terasa berat saat membuka banyak indikator/panel karena manipulasi DOM dan sinkronisasi state UI yang padat. VeloChart menerapkan **Zero-React-Re-render Tick Pipeline**:

1. **Core Stack**:
   - **React 19 + TypeScript + Vite**: Membangun shell aplikasi, toolbar, watchlist, modal, dan Admin Dashboard.
   - **Zustand (Atomic Selectors)**: Mengelola UI state (simbol aktif, layout grid, modal) tanpa cascading re-render.
   - **Tailwind CSS + Design Tokens**: Desain dark-mode presisi (`#0B0E14` / `#11151E` / `tabular-nums` monospace).
2. **Chart Engine (`lightweight-charts` v5 — Apache 2.0)**:
   - Mendukung **Multi-Pane native** (chart harga + volume + RSI + MACD dalam satu koordinat waktu sinkron).
   - Menggunakan **Series & Pane Primitives** untuk merender garis trendline, Fibonacci, zona Supply/Demand, dan Risk-Reward Box langsung di Canvas 2D pada GPU compositor.
3. **Zero-Re-Render Tick Pipe**:
   - Data WebSocket masuk ke **Shared Ring Buffer / ChartController** di luar pohon komponen React, lalu memanggil `series.update(candle)` langsung pada engine Canvas.
   - Watchlist rows dan header harga OHLCV menggunakan `requestAnimationFrame` throttling atau direct DOM text updates untuk angka yang berubah tiap milidetik.
4. **Off-Main-Thread Compute (Web Workers + Rust/WASM)**:
   - Kalkulasi 25+ indikator teknikal, agregasi custom timeframe (`3m`, `45m`), dan eksekusi *Strategy Backtester* (10.000+ candle) dijalankan di **Web Worker** (dengan opsi Rust compiled to WASM) sehingga scroll dan zoom tidak pernah *frame-drop*.

---

## 3. Dual-Platform Strategy: Web + Desktop Trade-Offs

| Pendekatan | Ukuran Bundle | RAM Idle | Akses Sistem (SQLite, Multi-Window, Tray) | Rekomendasi |
| :--- | :--- | :--- | :--- | :--- |
| **Tauri v2 (Rust + System WebView2/WKWebView)** | **~12–18 MB** | **~90–140 MB** | **Penuh** (SQLite lokal, multi-window, tray, hotkey global) | **PILIHAN UTAMA (V1–V2)** |
| **Electron (Chromium Bundled)** | ~120–180 MB | ~300–500 MB | Penuh, namun berat di RAM | Tidak disarankan kecuali butuh Chromium identik 100% |
| **Native Shell (Swift/C# + WebView)** | ~10 MB | ~150 MB | Kontrol OS paling maksimal (Acrylic/Liquid Glass) | Opsi V3 jika ingin *OS material feel* tingkat lanjut |

**Keuntungan Tauri v2 untuk VeloChart**:
- 95% kode UI (`apps/web` & `packages/chart-core`) dipakai ulang langsung di Web dan Desktop.
- Backend Rust bawaan Tauri bertindak sebagai **Local SQLite Cache** (untuk *offline Bar Replay* instan) sekaligus *bridge* untuk multi-monitor windowing.
- **Trade-off**: Di Windows menggunakan Edge WebView2 dan di macOS menggunakan WKWebView, sehingga harus diuji secara rutin di kedua engine agar rendering Canvas/CSS konsisten.

---

## 4. Backend, Real-Time Market Data & Alert Pipeline

- **Market Gateway & WS Multiplexer (`Rust + Axum + Tokio` atau `Go`)**:
  - Membuka **1 koneksi upstream** per simbol ke bursa (mis. Binance/Bybit/Indodax/Twelve Data), menormalisasi ke format OHLCV standar, lalu melakukan **fan-out** via WebSocket (MessagePack biner) ke ribuan client.
  - Menghindari batas rate-limit upstream dan menyembunyikan API key feed berbayar di server.
- **Time-Series Storage (`PostgreSQL + TimescaleDB`)**:
  - Menyimpan data historis candle di *hypertable* dengan *continuous aggregates* otomatis (tick/1m -> 5m, 15m, 1H, 1D).
- **Stateful Alert Evaluator**:
  - Mendengarkan stream harga dari Redis Pub/Sub.
  - Mengevaluasi kondisi Crossing Harga, Crossing Indikator, dan Garis Gambar secara *in-memory* dengan latensi `< 50 ms`, lalu memicu pengiriman ke Web Push, Desktop Notification, Telegram Bot API, Discord Webhook, atau Custom HTTP POST Webhook.
- **Dynamic Entitlement Engine (`PostgreSQL + Redis`)**:
  - Semua rules paket (`plan_features`), VIP gratis (`subscriptions`), diskon (`user_discounts`), dan override per-user (`user_entitlement_overrides`) disimpan di PostgreSQL dan di-cache di Redis (`entitlements:{userId}` TTL + invalidasi instan).
  - Saat admin menekan **"Publish"** atau mengubah akses user, server mempublikasikan event ke WebSocket user tersebut agar UI langsung menyesuaikan hak akses secara *real-time* tanpa logout.

---

## 5. Production Database Schema (PostgreSQL)

```sql
-- 1. Plans & Dynamic Feature Catalog
CREATE TABLE plans (
  id           TEXT PRIMARY KEY,              -- 'free', 'pro', 'elite'
  name         TEXT NOT NULL,
  price_usd    NUMERIC(10,2) NOT NULL DEFAULT 0,
  price_idr    INTEGER NOT NULL DEFAULT 0,
  is_public    BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order   INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE features (
  feature_key  TEXT PRIMARY KEY,              -- e.g. 'max_indicators_per_chart'
  label        TEXT NOT NULL,
  value_type   TEXT NOT NULL CHECK (value_type IN ('boolean', 'integer', 'enum')),
  description  TEXT
);

CREATE TABLE plan_features (
  plan_id      TEXT NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
  feature_key  TEXT NOT NULL REFERENCES features(feature_key) ON DELETE CASCADE,
  value_json   JSONB NOT NULL,                -- e.g. {"v": -1} or {"v": true} or {"v": "1m"}
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (plan_id, feature_key)
);

-- 2. Users, Paid Subscriptions & Free VIP (Comped) Grants
CREATE TABLE users (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email        TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  role         TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE subscriptions (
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

-- 3. Per-User Granular Overrides (Upgrade OR Restriction)
CREATE TABLE user_entitlement_overrides (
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
CREATE TABLE promo_codes (
  code            TEXT PRIMARY KEY,
  discount_type   TEXT NOT NULL CHECK (discount_type IN ('percent', 'fixed_usd', 'fixed_idr')),
  discount_value  NUMERIC(10,2) NOT NULL,
  max_redemptions INTEGER,
  redeemed_count  INTEGER NOT NULL DEFAULT 0,
  target_plan_id  TEXT REFERENCES plans(id),
  expires_at      TIMESTAMPTZ,
  is_active       BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE user_discounts (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  discount_type   TEXT NOT NULL CHECK (discount_type IN ('percent', 'fixed_usd', 'fixed_idr')),
  discount_value  NUMERIC(10,2) NOT NULL,
  reason          TEXT,
  expires_at      TIMESTAMPTZ,
  is_active       BOOLEAN NOT NULL DEFAULT TRUE
);

-- 5. Immutable Admin Audit Log
CREATE TABLE admin_audit_logs (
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

-- 6. User Workspaces, Drawings & Alerts
CREATE TABLE workspaces (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name         TEXT NOT NULL,
  layout_json  JSONB NOT NULL,
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE alerts (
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
```

---

## 6. Monorepo Folder Structure (Turborepo + pnpm)

```text
velochart/
├── apps/
│   ├── web/                  # React 19 + Vite PWA trading terminal
│   ├── desktop/              # Tauri v2 Rust wrapper + SQLite local cache + multi-window
│   └── admin/                # Admin Monetization, VIP Grants & Feature Matrix Control Plane
├── packages/
│   ├── chart-core/           # Wrapper Lightweight Charts v5, multi-pane sync, drawing primitives
│   ├── indicators-wasm/      # Rust -> WASM + TS technical indicators & backtester engine
│   ├── entitlements/         # Shared resolveEntitlement() types, hooks & FeatureGate components
│   └── ui/                   # Shared dark terminal design tokens & components
├── services/
│   ├── market-gateway/       # Rust (Axum + Tokio) WebSocket multiplexer & feed normalizer
│   ├── alert-worker/         # Stateful Redis stream alert evaluator + Telegram/Webhook dispatcher
│   └── core-api/             # Auth, billing (Midtrans/Xendit/Stripe), admin CRUD & audit logs
├── package.json
└── turbo.json
```

---

## 7. Performance & Reliability Budgets

| Metric | Target | Enforcement Mechanism |
| :--- | :--- | :--- |
| **Desktop Cold Start** | `< 400 ms` | Tauri v2 pre-warmed shell + local SQLite initial snapshot |
| **Cached Symbol Switch** | `< 30 ms` | IndexedDB (Web) / SQLite (Desktop) ring cache before network backfill |
| **Frame Pacing (10k Bars + 10 Indicators)** | `60–120 FPS` | Zero React tick re-renders + Web Worker/WASM indicator math |
| **Memory Ceiling (Desktop 4-Chart)** | `< 260 MB` | Ring-buffer capping & off-screen pane throttling |
| **Entitlement Sync After Admin Edit** | `< 2 s` | Redis pub/sub invalidation -> WebSocket `entitlement.updated` push |
