# 08 · Roadmap Eksekusi & Status Implementasi

Dokumen ini memetakan fase pengembangan dari [PRD Asli](./reference/PRD.md) beserta status implementasi aktual yang telah selesai dibangun dan diverifikasi di repository **VeloChart**.

---

## 1. Roadmap 4 Fase & Status Saat Ini

| Fase | Lingkup Pekerjaan | Status Saat Ini | Detail Implementasi di Repository |
| :--- | :--- | :---: | :--- |
| **Phase 1 — Core Terminal MVP** | Monorepo setup, Lightweight Charts v5 multi-pane, Crypto WS feed (Binance/Sim), 10+ indikator inti, drawing tools utama (`Ctrl+Shift+S` snapshot), `Cmd+K` palette, persistence lokal, Tauri v2 Desktop bridge & scaffold | **Selesai (100%)** | `apps/web`, `packages/chart-core`, `packages/ui`, `apps/web/src/services/desktopBridge.ts`, `apps/desktop/src-tauri` (SQLite WAL cache + detach window) |
| **Phase 2 — Pro Analysis, POS & Replay** | Multi-chart sync + Cloud Workspaces/Templates/Share URL, Intraday Bar Replay + Prop-Firm Challenge + PNG Score Card CSV export, Custom Timeframes, VeloScript IDE (Equity SVG, Sharpe, Markers, EMA Optimizer), 27 Indikator + Signal Screener, Smart R:R Position Sizer, Bot Webhook Presets (`3commas`/`cornix`/`telegram_vip`/`discord`) | **Selesai (100%)** | `packages/indicators-wasm`, `packages/chart-core`, `apps/web/src/components/`, `services/alert-worker` (`BotTemplate`) |
| **Phase 3 — Multi-Asset, Funnel & Control Plane** | Entitlement Engine 4 lapis + `ADDON_CATALOG` (`idx_live_pass`, `us_live_pass`), Contextual Upgrade Paywall + Checkout settlement, **7-Day Reverse Trial**, Admin Control Plane 5 modul (13 fitur, VIP, Override, Promo, **KOL Affiliate Revenue & Commission**, Audit Log) | **Selesai (Fondasi & API Lengkap)** | `packages/entitlements`, `services/core-api`, `apps/admin`, `infra/db/001..002.sql`, `docker-compose.yml` |
| **Phase 4 — Scale & Production Hardening** | Koneksi live DB/Redis driver di Core API, kredensial gateway pembayaran produksi (Midtrans/Xendit/Stripe SDK), feed bursa resmi BEI/NASDAQ berlisensi, stress test 100k WebSocket concurrent, installer Desktop multi-OS | **Siap Lanjut (Tahap Berikutnya)** | Skema SQL, kontrak endpoint, Rust Gateway `tokio::sync::broadcast`, dan arsitektur Tauri multi-window sudah siap diintegrasikan |

---

## 2. Daftar Verifikasi Teknis Terbaru

Seluruh komponen berikut telah dikompilasi dan diuji pada lingkungan eksekusi:

| Komponen / Suite | Perintah Uji | Hasil |
| :--- | :--- | :--- |
| `@velochart/entitlements` | `pnpm --filter @velochart/entitlements test` | **Lulus (5/5 test)** — Resolusi 4 lapis, VIP grant, override upgrade & abuse cap, expiry, Add-on & UPGRADE_TRIGGERS |
| `@velochart/indicators-wasm` (TS) | `pnpm --filter @velochart/indicators-wasm test` | **Lulus (5/5 test)** — 27 indikator, Heikin Ashi, agregasi 3m/45m, backtester VeloScript + Sharpe/Optimizer, `scanSymbolSignals` |
| `@velochart/chart-core` | `pnpm --filter @velochart/chart-core test` | **Lulus (6/6 test)** — Ring cache, timestamp ascending, Magnet O/H/L/C snap, SyncBus loop guard, `calculatePositionSize` (Crypto & Lot IDX) |
| `@velochart/core-api` | `pnpm --filter @velochart/core-api test` | **Lulus (3/3 test)** — Launch vs Monetization, VIP/override, Checkout Add-on & settlement, Test Webhook Bot, 7d Reverse Trial, KOL Affiliates |
| Rust Workspace (`indicators-wasm`, `market-gateway`, `alert-worker`) | `cargo test --workspace` | **Lulus (9/9 test)** — Math Rust, Binance kline normalization, MessagePack round-trip, hub fan-out, crossing alert & `BotTemplate` |
| Full Monorepo Build & Typecheck | `pnpm build && pnpm typecheck` | **Lulus (Exit Code 0)** — Semua 9 workspace (`entitlements`, `indicators-wasm`, `ui`, `chart-core`, `core-api`, `admin`, `web`, `desktop`) berhasil build & typecheck |

---

## 3. Langkah Produksi Selanjutnya (Production Checklist)

1. Sambungkan `services/core-api` ke pool **PostgreSQL (`postgres`/`pg`)** dan **Redis (`ioredis`)** menggunakan migrasi yang sudah tersedia di [`infra/db/`](../infra/db/001_initial_schema.sql).
2. Aktifkan bridge upstream nyata di `services/market-gateway` untuk aggregator Forex/IDX/US dengan membaca secret API key dari `.env` server.
3. Hubungkan callback webhook nyata untuk **Midtrans / Xendit** dan **Stripe** pada endpoint `POST /api/billing/checkout`, `POST /api/billing/complete`, & `POST /api/billing/webhook`.
4. Jalankan CI GitHub Actions lintas platform (Windows, macOS, Linux) untuk menghasilkan binary installer native **Tauri v2** (`apps/desktop`).

---

**Sebelumnya:** [07 · Struktur Monorepo & Development](./07-monorepo-and-development.md) · **Selanjutnya:** [09 · Panduan Deploy 100% Gratis (Opsi 1)](./09-free-deployment-guide.md) → · **Kembali ke:** [Pusat Dokumentasi](./README.md)
