# 08 · Roadmap Eksekusi & Status Implementasi

Dokumen ini memetakan fase pengembangan dari [PRD Asli](./reference/PRD.md) beserta status implementasi aktual yang telah selesai dibangun dan diverifikasi di repository **VeloChart**.

---

## 1. Roadmap 4 Fase & Status Saat Ini

| Fase | Lingkup Pekerjaan | Status Saat Ini | Detail Implementasi di Repository |
| :--- | :--- | :---: | :--- |
| **Phase 1 — Core Terminal MVP** | Monorepo setup, Lightweight Charts v5 multi-pane, Crypto WS feed (Binance/Sim), 10+ indikator inti, drawing tools utama, `Cmd+K` palette, persistence lokal, Tauri v2 Desktop scaffold | **Selesai (100%)** | `apps/web`, `packages/chart-core`, `packages/ui`, `apps/desktop/src-tauri` (lengkap dengan SQLite WAL cache) |
| **Phase 2 — Pro Analysis & Replay** | Multi-chart sync (`2×2`, `3×2`, `4×2`), Intraday Bar Replay + Paper Trading simulator + CSV export, Custom Timeframes (`3m`, `45m`, bebas), VeloScript IDE + Backtester, 27 Indikator, Alert & Telegram/Discord/JSON Webhook engine | **Selesai (100%)** | `packages/indicators-wasm` (TS + Rust), `apps/web/src/components/`, `services/alert-worker` |
| **Phase 3 — Multi-Asset & Control Plane** | Feed multi-market (Crypto/FX/IDX/US), PostgreSQL + TimescaleDB schema, Entitlement Engine 4 lapis, Admin Monetization Control Plane (13 fitur, VIP, Override, Promo, Audit Log), Core API + Billing Checkout calculator | **Selesai (Fondasi & API Lengkap)** | `packages/entitlements`, `services/core-api`, `apps/admin`, `infra/db/001..002.sql`, `docker-compose.yml` |
| **Phase 4 — Scale & Production Hardening** | Koneksi live DB/Redis driver di Core API, kredensial gateway pembayaran produksi (Midtrans/Xendit/Stripe SDK), feed bursa resmi BEI/NASDAQ berlisensi, stress test 100k WebSocket concurrent, installer Desktop multi-OS | **Siap Lanjut (Tahap Berikutnya)** | Skema SQL, kontrak endpoint, Rust Gateway `tokio::sync::broadcast`, dan arsitektur Tauri multi-window sudah siap diintegrasikan |

---

## 2. Daftar Verifikasi Teknis Terbaru

Seluruh komponen berikut telah dikompilasi dan diuji pada lingkungan eksekusi:

| Komponen / Suite | Perintah Uji | Hasil |
| :--- | :--- | :--- |
| `@velochart/entitlements` | `pnpm --filter @velochart/entitlements test` | **Lulus (5/5 test)** — Resolusi 4 lapis, VIP grant, override upgrade & abuse cap, expiry |
| `@velochart/indicators-wasm` (TS) | `pnpm --filter @velochart/indicators-wasm test` | **Lulus (4/4 test)** — 27 indikator, EMA/SMA/RSI/BB, Heikin Ashi, agregasi 3m/45m, backtester VeloScript |
| `@velochart/chart-core` | `pnpm --filter @velochart/chart-core test` | **Lulus (5/5 test)** — Ring cache, timestamp ascending, Magnet O/H/L/C snap, SyncBus loop guard |
| `@velochart/core-api` | `pnpm --filter @velochart/core-api test` | **Lulus (2/2 test)** — Launch vs Monetization preset, VIP/override precedence, Audit Log, Checkout diskon |
| Rust Workspace (`indicators-wasm`, `market-gateway`, `alert-worker`) | `cargo test --workspace` | **Lulus (8/8 test)** — Math Rust, Binance kline normalization, MessagePack round-trip, hub fan-out, crossing alert |
| Full Monorepo Build & Typecheck | `pnpm build && pnpm typecheck` | **Lulus (Exit Code 0)** — Semua 8 workspace TS/Vite berhasil build & typecheck |

---

## 3. Langkah Produksi Selanjutnya (Production Checklist)

1. Sambungkan `services/core-api` ke pool **PostgreSQL (`postgres`/`pg`)** dan **Redis (`ioredis`)** menggunakan migrasi yang sudah tersedia di [`infra/db/`](../infra/db/001_initial_schema.sql).
2. Aktifkan bridge upstream nyata di `services/market-gateway` untuk aggregator Forex/IDX/US dengan membaca secret API key dari `.env` server.
3. Hubungkan callback webhook nyata untuk **Midtrans / Xendit** dan **Stripe** pada endpoint `POST /api/billing/checkout` & `POST /api/billing/webhook`.
4. Jalankan CI GitHub Actions lintas platform (Windows, macOS, Linux) untuk menghasilkan binary installer native **Tauri v2** (`apps/desktop`).

---

**Sebelumnya:** [07 · Struktur Monorepo & Development](./07-monorepo-and-development.md) · **Kembali ke:** [Pusat Dokumentasi](./README.md)
