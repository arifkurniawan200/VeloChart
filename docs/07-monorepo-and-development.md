# 07 · Struktur Monorepo & Panduan Development

Dokumen ini menjadi buku panduan harian bagi developer & DevOps untuk memahami tata letak folder, konfigurasi lingkungan, menjalankan seluruh aplikasi & service secara lokal, serta menambah fitur baru.

---

## 1. Struktur Folder Monorepo

```text
VeloChart/
├── apps/
│   ├── web/                       # @velochart/web — Terminal Trading React 19 + Vite + Tailwind v4 + PWA
│   ├── admin/                     # @velochart/admin — Admin Monetization & Entitlement Control Plane
│   └── desktop/                   # @velochart/desktop — Wrapper Tauri v2 + SQLite WAL cache + Multi-Monitor
├── packages/
│   ├── ui/                        # @velochart/ui — Design system tokens (#0B0E14) & komponen bersama
│   ├── entitlements/              # @velochart/entitlements — Katalog 13 fitur, resolver 4 lapis & React Gate
│   ├── indicators-wasm/           # @velochart/indicators-wasm — 27 indikator, VeloScript, Worker & Rust crate
│   └── chart-core/                # @velochart/chart-core — Wrapper Lightweight Charts v5, feed, sync & drawings
├── services/
│   ├── core-api/                  # @velochart/core-api — Hono v4 REST + SSE + billing + admin API
│   ├── market-gateway/            # Rust + Axum 0.8 + Tokio WS multiplexer (JSON / MessagePack)
│   └── alert-worker/              # Rust stateful alert evaluator + Telegram/Discord/JSON webhook
├── infra/
│   └── db/
│       ├── 001_initial_schema.sql # Skema 10 tabel PostgreSQL + TimescaleDB hypertable & aggregates
│       └── 002_seed_launch_mode.sql # Seed Launch Mode, 13 feature_key, user contoh & promo codes
├── docs/                          # Dokumentasi produk, arsitektur, API & arsip blueprint
├── docker-compose.yml             # TimescaleDB (PostgreSQL 16) + Redis 7
├── Cargo.toml                     # Root Rust workspace (indicators-wasm, market-gateway, alert-worker)
├── pnpm-workspace.yaml            # Definisi workspace pnpm
├── turbo.json                     # Konfigurasi task pipeline Turborepo
├── tsconfig.base.json             # Base TypeScript 5.9 strict config
├── .env.example                   # Template seluruh environment variable
├── LICENSE                        # Lisensi MIT VeloChart
└── NOTICE                         # Atribusi Apache 2.0 untuk TradingView Lightweight Charts™
```

---

## 2. Prasyarat Lingkungan

- **Node.js**: `>= 22.x`
- **pnpm**: `>= 12.x`
- **Rust & Cargo**: `>= 1.85` (terverifikasi pada `rustc 1.100.0`)
- **Docker & Docker Compose** (opsional untuk menjalankan PostgreSQL + TimescaleDB & Redis lokal)
- **Untuk Build Desktop Tauri v2**:
  - **Windows**: Visual Studio C++ Build Tools + Edge WebView2 (terpasang bawaan di Windows 11).
  - **macOS**: Xcode Command Line Tools (`xcode-select --install`).
  - **Linux**: `libwebkit2gtk-4.1-dev build-essential curl wget file libssl-dev libgtk-3-dev librsvg2-dev`.

---

## 3. Konfigurasi Variabel Lingkungan (`.env`)

Salin `.env.example` menjadi `.env` di root repository:

| Variabel | Default | Kegunaan |
| :--- | :--- | :--- |
| `VITE_WEB_PORT` | `5173` | Port development server `apps/web` |
| `VITE_ADMIN_PORT` | `5174` | Port development server `apps/admin` |
| `VITE_CORE_API_URL` | `http://localhost:4000` | URL backend `core-api` yang diakses Web & Admin |
| `VITE_MARKET_GATEWAY_WS` | `ws://localhost:4100/ws` | Endpoint WebSocket Market Gateway |
| `CORE_API_PORT` | `4000` | Port HTTP Hono Core API |
| `MARKET_GATEWAY_PORT` | `4100` | Port HTTP/WS Rust Market Gateway |
| `DATABASE_URL` | `postgres://velochart:velochart_dev@localhost:5432/velochart` | Koneksi PostgreSQL + TimescaleDB |
| `REDIS_URL` | `redis://localhost:6379` | Koneksi Redis cache & Pub/Sub |
| `MIDTRANS_SERVER_KEY` / `XENDIT_SECRET_KEY` / `STRIPE_SECRET_KEY` | Kosong | Kredensial payment gateway produksi |
| `TELEGRAM_BOT_TOKEN` | Kosong | Token bot Telegram untuk delivery alert |

---

## 4. Menjalankan Secara Lokal

### 4.1 Instalasi Awal
```bash
pnpm install
```

### 4.2 Menjalankan Seluruh Aplikasi TypeScript (Web, Admin, Core API)
```bash
# Jalankan semuanya secara paralel:
pnpm dev

# Atau jalankan masing-masing di terminal terpisah:
pnpm dev:api     # Core API      -> http://localhost:4000
pnpm dev:web     # Web Terminal  -> http://localhost:5173
pnpm dev:admin   # Admin Plane   -> http://localhost:5174
```
> **Catatan:** Baik `apps/web` maupun `apps/admin` tetap dapat berjalan mulus secara mandiri meskipun `core-api` tidak sedang aktif (otomatis memakai *fallback* state lokal Launch Mode). Ketika `core-api` aktif, setiap perubahan dari Admin otomatis tersinkron ke Web Terminal via SSE dalam `< 2 detik`.

### 4.3 Menjalankan Service Rust (Market Gateway & Alert Worker)
```bash
# Terminal 1: Market Gateway (Port 4100)
cargo run -p velochart-market-gateway

# Terminal 2: Alert Worker
cargo run -p velochart-alert-worker
```

### 4.4 Menjalankan Database PostgreSQL + TimescaleDB & Redis (Docker)
```bash
docker compose up -d
```
Container TimescaleDB otomatis mengeksekusi [`001_initial_schema.sql`](../infra/db/001_initial_schema.sql) dan [`002_seed_launch_mode.sql`](../infra/db/002_seed_launch_mode.sql) pada boot pertama.

### 4.5 Menjalankan Desktop App (Tauri v2)
Di mesin target yang memiliki library WebView OS:
```bash
pnpm --filter @velochart/desktop dev:tauri
# Untuk packaging installer (.exe/.dmg/.AppImage):
pnpm --filter @velochart/desktop build:tauri
```
> **Catatan Linux Headless:** `apps/desktop/src-tauri` sengaja dipisahkan dari `members` pada root `Cargo.toml` agar `cargo test --workspace` dapat berjalan di container CI/CD Linux tanpa memerlukan `libwebkit2gtk-4.1-dev`.

---

## 5. Build, Typecheck & Pengujian Otomatis

| Perintah | Cakupan |
| :--- | :--- |
| `pnpm build` | Build seluruh paket (`ui`, `entitlements`, `indicators-wasm`, `chart-core`), `core-api`, serta bundle Vite `apps/web` & `apps/admin` |
| `pnpm typecheck` | Jalankan `tsc --noEmit` ketat di seluruh workspace TypeScript |
| `pnpm test` | Jalankan seluruh unit & integration test Vitest (`entitlements`, `indicators-wasm`, `chart-core`, `core-api`) |
| `pnpm test:rust` / `cargo test --workspace` | Kompilasi & uji crate Rust (`indicators-wasm`, `market-gateway`, `alert-worker`) |
| `pnpm turbo:build` | Build menggunakan Turborepo (pada sistem dengan binary `pnpm` native) |

> **Catatan Lingkungan `pnpm` Wrapper:** Pada environment Linux di mana `pnpm` terpasang sebagai wrapper script tanpa shebang (`# ...`), Turborepo (`execve`) dapat memunculkan `Exec format error (os error 8)`. Karena itu script utama `build`, `typecheck`, dan `test` di `package.json` menggunakan runner topologis bawaan `pnpm -r --if-present`, sementara `turbo.json` dan script `turbo:build` tetap tersedia untuk environment CI dengan binary `pnpm` native.

---

## 6. Panduan Kontributor: Menambah Fitur Baru

### A. Menambah Indikator Teknikal Baru
1. Tambahkan ID baru pada tipe `IndicatorId` di [`packages/indicators-wasm/src/types.ts`](../packages/indicators-wasm/src/types.ts).
2. Daftarkan metadata indikator (`name`, `category`, `placement`: `"overlay"` atau `"pane"`, `color`) ke `INDICATOR_CATALOG` dan tambahkan logika perhitungannya di `computeIndicator()` dalam [`packages/indicators-wasm/src/indicators.ts`](../packages/indicators-wasm/src/indicators.ts).
3. Tambahkan unit test di [`packages/indicators-wasm/src/__tests__/indicators.test.ts`](../packages/indicators-wasm/src/__tests__/indicators.test.ts). UI modal & chart pane otomatis mengenali indikator baru tanpa modifikasi tambahan!

### B. Menambah Feature Flag Monetisasi Baru
1. Tambahkan `feature_key` baru pada `FeatureKey`, `FeatureValueMap`, `FEATURE_CATALOG`, `LAUNCH_MODE_MATRIX`, dan `MONETIZATION_MATRIX` di [`packages/entitlements/src/catalog.ts`](../packages/entitlements/src/catalog.ts).
2. Tambahkan baris seed SQL-nya di [`infra/db/002_seed_launch_mode.sql`](../infra/db/002_seed_launch_mode.sql) dan schema validasi Zod di [`services/core-api/src/app.ts`](../services/core-api/src/app.ts).
3. Gunakan hook `useFeature("<key>")` atau `<FeatureGate feature="<key>">` di UI `apps/web`.

---

**Sebelumnya:** [06 · Skema Database & API](./06-database-and-api.md) · **Selanjutnya:** [08 · Roadmap & Status Implementasi](./08-roadmap-and-status.md) →
