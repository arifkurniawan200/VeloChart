# VeloChart

**High-Speed Multi-Asset Charting Terminal (60–120 FPS) & Dynamic Monetization Control Plane**  
*Web App (PWA) & Native-Feel Desktop App (Tauri v2) untuk Crypto, Forex & Metals, Saham Indonesia (IDX), dan Saham Global (US Equities).*

---

## Coba Langsung (Live Demo)

Aplikasi dapat langsung dibuka di browser secara gratis tanpa instalasi:

| Aplikasi | Link Live | Kegunaan |
| :--- | :--- | :--- |
| **VeloChart Trading Terminal** | **[Buka VeloChart Terminal →](https://arifkurniawan200.github.io/VeloChart/)** | Multi-chart candlestick (`60–120 FPS`), 27 indikator, Bar Replay + Prop Challenge, VeloScript IDE, Signal Screener, Bot Webhook, & Smart R:R |
| **Admin Monetization Control Plane** | **[Buka Admin Dashboard →](https://arifkurniawan200.github.io/VeloChart/admin/)** | Ubah Feature Matrix (`Launch Mode ↔ Monetization Mode`), Free VIP Grant, 7d Trial, Per-User Override, Promo & KOL Affiliate |

**Yang bisa langsung dicoba (tanpa login):**
- Klik **`Binance WS`** di toolbar kanan atas untuk menyalakan feed harga Crypto real-time langsung dari Binance Public WebSocket.
- Coba **Bar Replay + Prop Challenge**, **Signal Screener** (tab kanan), **VeloScript IDE + EMA Optimizer**, dan **Smart R:R** (`Long/Short R:R` + kalkulasi lot saham BEI).
- Buka **Admin Control →** dari pojok kanan atas, ubah ke **`Monetization Mode` → Publish Matrix**, lalu ganti profil ke **`Dimas (Free Tier)`** di Status Bar Terminal — perubahan langsung aktif di tab browser yang sama via **Edge Sync (`< 50 ms`)**.
- Tekan **`Ctrl+K` / `Cmd+K`** untuk Command Palette dan **`Ctrl+Shift+S` / `Cmd+Shift+S`** untuk mengunduh snapshot chart PNG.

---

## Mengapa VeloChart?

TradingView versi gratis saat ini membatasi trader pada **2 indikator**, **1 chart per tab**, **3 alert tanpa webhook**, **tanpa Bar Replay intraday**, **30 gambar**, dan **iklan**. **VeloChart** dibangun untuk melampaui batasan tersebut:

| Fitur / Kapabilitas | TradingView Free | VeloChart (Launch Mode) | VeloChart (Monetization Mode) |
| :--- | :--- | :--- | :--- |
| **Performa Tick Rendering** | DOM-heavy | **0 React Re-render per Tick** (Lightweight Charts v5 GPU Canvas) | Sama cepatnya (`60–120 FPS`) |
| **Indikator per Chart** | Maks. 2 | **Unlimited (`-1`)** — 27 indikator built-in | Free `5` · Pro `25` · Elite `∞` |
| **Multi-Chart Layout** | 1 chart / tab | **Hingga `4×2` (8 pane)** + Sync, Cloud Templates & Share URL (`#vc=`) | Free `2` · Pro `4` · Elite `8` |
| **Intraday Bar Replay** | Harian (`1D`) saja | **Semua timeframe (`1m+`) + Prop-Firm Exam + PNG Score Card** | Free `1H+` · Pro/Elite `1m+` · `7d Reverse Trial` |
| **Custom Scripting** | Pine Script terbatas | **VeloScript IDE** (Equity SVG, Sharpe, Chart Markers, EMA Optimizer) | Aktif di semua tier |
| **Signal Screener & R:R** | Berbayar / manual | **Live Signal Screener** + **Smart R:R Sizer** (Crypto & Lot BEI) + `Ctrl+Shift+S` Snapshot | Built-in di terminal |
| **Alert & Bot Webhooks** | Maks. 3, no webhook | **Unlimited + Bot Templates** (`3Commas`, `Cornix`, `Telegram VIP`, `Discord`) + Test Send | Free `10` · Pro `100` · Elite `∞` |
| **Data IDX & US Live** | Delayed / add-on mahal | Delayed 15m gratis + badge **`Unlock Live →`** (**IDX Pass `Rp79rb` / US Pass `Rp109rb`**) | Modular pass atau include di Elite |
| **Desktop App** | Electron (~300–500 MB RAM) | **Tauri v2 (~90–140 MB RAM) + Offline 100k Pack + Detach Multi-Monitor** | Multi-monitor pada Pro/Elite |
| **Monetisasi & Growth** | Hardcoded plan | **Admin Control Plane** + **KOL Affiliate Tracking** + **7d Trial** + Live SSE (`< 2 detik`) | Kontrol penuh tanpa redeploy |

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
                             +--> [services/alert-worker] (3Commas / Cornix / TG VIP / Discord)
```

---

## Paket & Service di Monorepo

| Workspace | Paket / Binary | Teknologi | Peran Utama |
| :--- | :--- | :--- | :--- |
| `apps/web` | `@velochart/web` | React 19, Vite 8, Tailwind v4, Zustand | Terminal trading utama (PWA), `Cmd+K`, `Ctrl+Shift+S`, Prop Replay, VeloScript IDE, Screener, Contextual Paywall |
| `apps/admin` | `@velochart/admin` | React 19, Vite 8, Tailwind v4 | Control Plane 5 modul: 13-feature matrix, Free VIP & 7d Trial, Overrides, Promo/KOL Affiliates, Audit Log |
| `apps/desktop` | `velochart-desktop` | Tauri v2, Rust, `rusqlite` | Aplikasi desktop ringan, SQLite cache 100k+ bar, multi-monitor `detach`, tray & global hotkey |
| `packages/chart-core` | `@velochart/chart-core` | Lightweight Charts v5.3, Canvas2D | `ChartController` multi-pane, `CandleRingCache`, Binance WS / Sim feed, 12 drawing tools, R:R Sizer & Branded Snapshot |
| `packages/indicators-wasm` | `@velochart/indicators-wasm` | TypeScript + Web Worker + Rust | 27 indikator teknikal, Screener sinyal live, EMA Parameter Optimizer, VeloScript backtester (Sharpe & Equity) |
| `packages/entitlements` | `@velochart/entitlements` | TypeScript + React Context | Resolusi prioritas 4 lapis (`Override > Comped VIP > Paid/Trial > Free`), `ADDON_CATALOG`, & `UPGRADE_TRIGGERS` |
| `packages/ui` | `@velochart/ui` | Tailwind v4 `@theme` + React 19 | Token desain dark terminal (`#0B0E14`) & komponen UI bersama |
| `services/core-api` | `@velochart/core-api` | Hono v4, `@hono/node-server`, Zod | REST API entitlement, SSE real-time push, Instant Checkout settlement, Reverse Trial, Bot Test Webhook & KOL Affiliates |
| `services/market-gateway` | `velochart-market-gateway` | Rust, Axum 0.8, Tokio, MessagePack | Multiplexer 1-to-N WebSocket feed & normalizer OHLCV |
| `services/alert-worker` | `velochart-alert-worker` | Rust, Tokio | Evaluator stateful edge-crossing (`< 50 ms`) & formatter `BotTemplate` (3Commas/Cornix/TG VIP/JSON) |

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
9. [09 · Panduan Deploy 100% Gratis (Cloudflare Pages + Render Free)](./docs/09-free-deployment-guide.md)
- **Arsip Blueprint Asli:** [PRD.md](./docs/reference/PRD.md) · [TECH-STACK-ARCHITECTURE.md](./docs/reference/TECH-STACK-ARCHITECTURE.md)
