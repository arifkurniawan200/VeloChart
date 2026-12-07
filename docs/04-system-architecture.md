# 04 · Arsitektur Sistem End-to-End

Dokumen ini menjelaskan bagaimana data mengalir dari bursa hingga pixel di layar dalam **60–120 FPS**, bagaimana kalkulasi berat diisolasi di *Worker*, serta bagaimana kontrol monetisasi disinkronkan dalam `< 2 detik`.

---

## 1. Diagram Arsitektur Menyeluruh

```mermaid
flowchart TD
    subgraph Clients["Client Apps (React 19 + TypeScript + Tailwind v4)"]
        WEB["Web Terminal PWA (apps/web :5173)"]
        DESK["Desktop App Tauri v2 + SQLite (apps/desktop)"]
        ADM["Admin Control Plane (apps/admin :5174)"]
    end

    subgraph Engine["Client Rendering & Compute"]
        CTRL["ChartController (Zero-React-Re-render)"]
        LWC["Lightweight Charts v5 + Canvas2D Drawing Overlay"]
        WW["Web Workers + Rust/WASM (27 Indikator & VeloScript)"]
    end

    WEB --> CTRL
    DESK --> CTRL
    CTRL --> LWC
    CTRL <--> WW

    subgraph Backend["Backend Services"]
        GW["Market Gateway (Rust Axum 0.8 + Tokio :4100)"]
        API["Core & Entitlement API (Hono v4 :4000)"]
        ALERT["Stateful Alert Worker (Rust)"]
    end

    WEB <-->|"WS JSON / MessagePack"| GW
    DESK <-->|"WS JSON / MessagePack"| GW
    WEB <-->|"REST + SSE Entitlement Sync"| API
    ADM <-->|"Admin CRUD + Matrix Publish"| API

    subgraph Exchanges["Upstream Market Feeds"]
        BIN["Binance / Bybit / Indodax WS (Crypto)"]
        FX["Forex / IDX / US Feed Aggregators"]
    end

    BIN --> GW
    FX --> GW
    GW -->|"Pub/Sub Ticks"| ALERT
    ALERT -->|"Telegram / Discord / JSON Webhook / Desktop"| Clients

    subgraph Storage["Persistence & Edge Cache"]
        PG["PostgreSQL 16 + TimescaleDB"]
        RD["Redis 7 (entitlements:{userId} & Pub/Sub)"]
    end

    API <--> PG
    API <--> RD
    GW --> PG
```

---

## 2. Pipeline Zero-React-Re-render (Rahasia 60–120 FPS)

Pada aplikasi React biasa, menyimpan harga *tick* WebSocket di state React memicu *reconciliation* Virtual DOM puluhan kali per detik dan menyebabkan UI tersendat saat membuka 4–8 chart sekaligus. VeloChart memisahkan **state diskrit UI** (Zustand) dari **pipa data *high-frequency***:

```mermaid
sequenceDiagram
    participant WS as MarketFeedManager (Binance WS / Gateway)
    participant Cache as CandleRingCache (100k Bars)
    participant Ctrl as ChartController (Non-React)
    participant LWC as Lightweight Charts v5 Canvas
    participant HUD as OHLCV HUD (DOM Ref + rAF)

    WS->>Cache: upsertBar(symbol, tf, bar)
    WS->>Ctrl: pushLiveBar(bar)
    Ctrl->>LWC: series.update(bar) [Direct GPU Canvas]
    Ctrl->>HUD: scheduleHud() via requestAnimationFrame
    Note over HUD: Mutasi langsung hudRef.innerHTML<br/>0 React Re-render per Tick!
```

**Prinsip Utama:**
1. Zustand (`useTerminalStore`) hanya menyimpan perubahan diskrit seperti pergantian simbol, layout (`2×2`), daftar indikator aktif, atau status modal.
2. `marketFeed` dan `ChartController` hidup di luar pohon komponen React.
3. Setiap pembaruan harga hanya memanggil `mainSeries.update(...)` dan memperbarui HUD lewat `requestAnimationFrame` + referensi DOM langsung.

---

## 3. Off-Main-Thread Compute (Web Workers + Rust/WASM)

- Seluruh 27 indikator (`EMA`, `Supertrend`, `Ichimoku`, `VPVR`, `RSI`, `MACD`, `Stochastic`, `ADX`, dll.), agregasi timeframe kustom (`3m`, `7m`, `45m`), serta simulasi **VeloScript Strategy Backtester** diimplementasikan di `packages/indicators-wasm`.
- Modul ini menyediakan:
  1. **Web Worker Runtime (`src/worker.ts`)**: Menerima pesan `COMPUTE_INDICATORS`, `AGGREGATE_TF`, dan `RUN_VELOSCRIPT`.
  2. **Rust Core Crate (`src/lib.rs`)**: Siap dikompilasi ke WebAssembly (`--features wasm`) untuk percepatan kalkulasi pada dataset 10.000+ candle.

---

## 4. Sinkronisasi Entitlement Real-Time (`< 2 detik`)

Ketika Admin menekan **"Publish Matrix to Edge Cache"** atau mengubah VIP/override pengguna di `apps/admin`, terminal pengguna yang sedang aktif langsung menyesuaikan hak akses tanpa perlu *refresh* atau *logout*:

```mermaid
sequenceDiagram
    participant Admin as Admin Dashboard (:5174)
    participant API as Core API (Hono :4000)
    participant Store as PostgreSQL + Redis Cache
    participant SSE as SSE Stream (/api/entitlements/stream)
    participant Web as Web Terminal (:5173)

    Admin->>API: POST /api/admin/matrix/publish atau PUT /api/admin/users/:id/access
    API->>Store: Simpan aturan baru + Catat Audit Log + Invalidate Redis
    API->>SSE: Broadcast event matrix.published / entitlement.updated
    SSE-->>Web: Push event real-time (< 2 detik)
    Web->>API: GET /api/entitlements/:userId
    API-->>Web: Snapshot hak akses baru + provenance
    Web->>Web: Perbarui EntitlementProvider & FeatureGate UI seketika
```

---

## 5. Market Gateway 1-to-N Fan-Out & Stateful Alert Worker

1. **Market Gateway (`services/market-gateway`)**:
   - Membuka **1 koneksi upstream** per simbol ke bursa sumber, menormalisasi pesan (`normalize_binance_kline`) menjadi `NormalizedCandle` / `TickEvent`.
   - Menggunakan `tokio::sync::broadcast` untuk mendistribusikan *tick* secara paralel ke ribuan klien WebSocket dalam format **JSON** atau **MessagePack biner** (`?encoding=msgpack`).
   - Menghemat kuota *rate-limit* bursa serta menyembunyikan API key feed berbayar (IDX/US) di sisi server.
2. **Stateful Alert Evaluator (`services/alert-worker`)**:
   - Menyimpan snapshot harga & nilai indikator sebelumnya per simbol secara *in-memory*.
   - Mendeteksi *edge-crossing* (`PriceCrossingUp`, `PriceCrossingDown`, `EmaGoldenCross`, `RsiBelow`) sekali per kejadian (*one-shot*) sehingga tidak membanjiri pengguna dengan notifikasi duplikat.
   - Memformat payload siap kirim untuk **Telegram Bot**, **Discord Embed**, dan **Custom JSON POST Webhook**.

---

**Sebelumnya:** [03 · Tech Stack & Keputusan Teknis](./03-tech-stack.md) · **Selanjutnya:** [05 · Monetisasi & Dynamic Feature-Gating](./05-monetization-and-entitlements.md) →
