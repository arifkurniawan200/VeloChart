# VeloChart

**High-Speed Multi-Asset Charting Terminal (60–120 FPS) & Dynamic Monetization Control Plane**  
*Web App (PWA) & Native-Feel Desktop App (Tauri v2) untuk Crypto, Forex & Metals, Saham Indonesia (IDX), dan Saham Global (US Equities).*

---

## Mengapa VeloChart?

TradingView versi gratis saat ini membatasi trader pada **2 indikator**, **1 chart per tab**, **3 alert tanpa webhook**, **tanpa Bar Replay intraday**, **30 gambar**, dan **iklan**. **VeloChart** dibangun untuk melampaui batasan tersebut:

| Fitur / Kapabilitas | TradingView Free | VeloChart (Launch Mode) | VeloChart (Monetization Mode) |
| :--- | :--- | :--- | :--- |
| **Performa Tick Rendering** | DOM-heavy | **0 React Re-render per Tick** (Lightweight Charts v5 GPU Canvas) | Sama cepatnya (`60–120 FPS`) |
| **Indikator per Chart** | Maks. 2 | **Unlimited (`-1`)** — 27 indikator built-in | Free `5` · Pro `25` · Elite `∞` |
| **Multi-Chart Layout** | 1 chart / tab | **Hingga `4×2` (8 pane)** + Sync Crosshair/Symbol/TF/Drawings | Free `2` · Pro `4` · Elite `8` |
| **Intraday Bar Replay** | Harian (`1D`) saja | **Semua timeframe (`1m+`) + Paper Trading + CSV Export** | Free `1H+` · Pro/Elite `1m+` |
| **Custom Scripting** | Pine Script terbatas | **VeloScript IDE & Strategy Backtester** (Equity, PF, Winrate, DD) | Aktif di semua tier |
| **Alert & Webhooks** | Maks. 3, no webhook | **Unlimited + Telegram / Discord / Custom JSON Webhook** | Free `10` · Pro `100` · Elite `∞` |
| **Desktop App** | Electron (~300–500 MB RAM) | **Tauri v2 (~90–140 MB RAM) + SQLite 100k+ offline cache** | Multi-monitor pada Pro/Elite |
| **Monetisasi Dinamis** | Hardcoded plan | **Admin Control Plane** + Live SSE Sync (`< 2 detik`) | Kontrol penuh tanpa redeploy |

---

## Arsitektur Singkat

```text
  [apps/web :5173]   [apps/desktop (Tauri v2)]   [apps/admin :5174]
          \                     |                      /
           +-----> ChartController (0-Re-render) <----+
                   + Web Workers / Rust WASM          | REST + SSE (<2s)
                   + @velochart/entitlements          v
                             |               [services/core-api :4000]
                             v                        |
              [services/market-gateway :4100]         +--> PostgreSQL + TimescaleDB
                    (Rust + Axum 0.8 + Tokio)         +--> Redis 7 Cache & Pub/Sub
                             |
                             +--> [services/alert-worker] (TG / Discord / JSON Webhook)
```

---

## Paket & Service di Monorepo

| Workspace | Paket / Binary | Teknologi | Peran Utama |
| :--- | :--- | :--- | :--- |
| `apps/web` | `@velochart/web` | React 19, Vite 8, Tailwind v4, Zustand | Terminal trading utama (PWA), `Cmd+K`, Bar Replay, VeloScript IDE, DOM |
| `apps/admin` | `@velochart/admin` | React 19, Vite 8, Tailwind v4 | Control Plane 13-feature matrix, Free VIP grants, Per-user overrides, Promo & Audit Log |
| `apps/desktop` | `velochart-desktop` | Tauri v2, Rust, `rusqlite` | Aplikasi desktop ringan, SQLite cache 100k+ bar, multi-monitor, tray & global hotkey |
| `packages/chart-core` | `@velochart/chart-core` | Lightweight Charts v5.3, Canvas2D | `ChartController` multi-pane, `CandleRingCache`, Binance WS / Sim feed, 12 drawing tools |
| `packages/indicators-wasm` | `@velochart/indicators-wasm` | TypeScript + Web Worker + Rust | 27 indikator teknikal, Heikin Ashi, agregasi custom TF (`3m`/`45m`), VeloScript backtester |
| `packages/entitlements` | `@velochart/entitlements` | TypeScript + React Context | Resolusi prioritas 4 lapis (`Override > Comped VIP > Paid > Free`) & `<FeatureGate>` |
| `packages/ui` | `@velochart/ui` | Tailwind v4 `@theme` + React 19 | Token desain dark terminal (`#0B0E14`) & komponen UI bersama |
| `services/core-api` | `@velochart/core-api` | Hono v4, `@hono/node-server`, Zod | REST API entitlement, SSE real-time push, admin CRUD, & checkout billing kalkulator |
| `services/market-gateway` | `velochart-market-gateway` | Rust, Axum 0.8, Tokio, MessagePack | Multiplexer 1-to-N WebSocket feed & normalizer OHLCV |
| `services/alert-worker` | `velochart-alert-worker` | Rust, Tokio | Evaluator stateful edge-crossing (`< 50 ms`) & formatter Telegram/Discord/JSON |

---

## Quick Start (3 Langkah)

```bash
# 1. Install seluruh dependensi monorepo
pnpm install

# 2. Jalankan Core API (:4000), Web Terminal (:5173), dan Admin Dashboard (:5174)
pnpm dev

# 3. (Opsional) Jalankan database TimescaleDB + Redis dan backend Rust
docker compose up -d
cargo run -p velochart-market-gateway
```

Setelah berjalan, buka:
- **Trading Terminal:** `http://localhost:5173` (tekan `Ctrl+K` / `Cmd+K` untuk Command Palette)
- **Admin Monetization Control Plane:** `http://localhost:5174` (coba ubah **Launch Mode ↔ Monetization Mode** lalu tekan **Publish Matrix to Edge Cache** — perubahan langsung aktif di Terminal dalam `< 2 detik`!)

---

## Verifikasi & Pengujian

```bash
pnpm build        # Build seluruh packages, core-api, apps/web, dan apps/admin
pnpm typecheck    # Strict TypeScript check di semua workspace
pnpm test         # Unit & API integration tests (Vitest)
cargo test --workspace   # Unit tests crate Rust (indicators, market-gateway, alert-worker)
```

---

## Indeks Dokumentasi Lengkap

Baca dokumentasi lengkap dan terstruktur di folder [`docs/`](./docs/README.md):

1. [01 · Gambaran Produk, Positioning & Strategi Pasar](./docs/01-product-overview.md)
2. [02 · Panduan Fitur Lengkap (27 Indikator, VeloScript, Replay, Drawings, Desktop)](./docs/02-features.md)
3. [03 · Tech Stack, Keputusan Teknis & Lisensi](./docs/03-tech-stack.md)
4. [04 · Arsitektur Sistem End-to-End & Pipeline Zero-Re-render](./docs/04-system-architecture.md)
5. [05 · Sistem Monetisasi, VIP Grants & Dynamic Feature-Gating](./docs/05-monetization-and-entitlements.md)
6. [06 · Skema Database (PostgreSQL + TimescaleDB), Redis & Kontrak API](./docs/06-database-and-api.md)
7. [07 · Struktur Monorepo, Runbook Lokal & Panduan Kontributor](./docs/07-monorepo-and-development.md)
8. [08 · Roadmap Eksekusi & Status Implementasi](./docs/08-roadmap-and-status.md)
- **Arsip Blueprint Asli:** [PRD.md](./docs/reference/PRD.md) · [TECH-STACK-ARCHITECTURE.md](./docs/reference/TECH-STACK-ARCHITECTURE.md)
