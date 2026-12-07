# 03 · Tech Stack & Keputusan Teknis

Dokumen ini merinci seluruh teknologi yang dipakai di monorepo **VeloChart**, versi aktual yang terpasang, serta alasan rekayasa (*engineering rationale*) di balik setiap keputusan arsitektur.

---

## 1. Ringkasan Stack per Lapisan

| Lapisan | Teknologi & Versi | Paket di Monorepo | Alasan Pemilihan |
| :--- | :--- | :--- | :--- |
| **Monorepo & Package Manager** | **pnpm `12.x`** + **Turborepo `2.11.x`** | Root (`/`) | Berbagi paket internal (`workspace:*`) dengan instalasi deterministik dan caching build |
| **UI Framework** | **React `19.3`** + **TypeScript `~5.9.3`** + **Vite `8.4`** | `apps/web`, `apps/admin`, `packages/ui` | Ekosistem matang, compile instan, strict type-safety end-to-end |
| **Styling & Design System** | **Tailwind CSS `4.3`** (`@tailwindcss/vite`) | `packages/ui/src/tokens.css` | CSS-first `@theme` tanpa runtime overhead, konsistensi token dark terminal (`#0B0E14`) |
| **State Management** | **Zustand `5.1`** | `apps/web` | Atomic selector mencegah cascading re-render pada toolbar, modal, dan layout |
| **Charting Engine** | **TradingView Lightweight Charts™ `5.3`** (Apache 2.0) | `packages/chart-core` | Rendering Canvas 2D GPU-composited, dukungan native **Multi-Pane v5**, bundle ~35 kB |
| **Off-Main-Thread Compute** | **Web Workers** + **Rust (`velochart-indicators-wasm`)** | `packages/indicators-wasm` | Kalkulasi 27 indikator, agregasi custom TF, dan backtest tidak memblokir scroll/zoom UI |
| **Desktop Wrapper** | **Tauri v2** + **Rust** + **SQLite (`rusqlite`)** | `apps/desktop/src-tauri` | Bundle ~12–18 MB dan RAM ~90–140 MB, akses SQLite lokal & multi-monitor native |
| **Core & Billing API** | **Hono `4.13`** + **`@hono/node-server` `2.1`** + **Zod `4.6`** | `services/core-api` | Router Web Standards super cepat, validasi skema ketat, dukungan SSE real-time bawaan |
| **Market Data Gateway** | **Rust** + **Axum `0.8`** + **Tokio `1.x`** + **MessagePack (`rmp-serde`)** | `services/market-gateway` | Multiplexer 1-ke-N aman memori dengan footprint minimal untuk puluhan ribu klien WS |
| **Alert & Webhook Worker** | **Rust** + **Tokio** | `services/alert-worker` | Evaluasi *crossing* stateful in-memory dengan latensi `< 50 ms` |
| **Database & Cache** | **PostgreSQL 16 + TimescaleDB** & **Redis 7** | `infra/db/`, `docker-compose.yml` | Hypertable + continuous aggregates untuk OHLCV, Redis untuk cache entitlement `< 3 ms` |
| **Testing** | **Vitest `5.1`** (TS/API) & **Cargo Test** (Rust) | Semua paket & service | Verifikasi deterministik lintas TypeScript dan Rust |

---

## 2. Analisis Trade-Off Arsitektur

### 2.1 Desktop Shell: Tauri v2 vs Electron vs Native Shell

| Kriteria | **Tauri v2 (Pilihan Utama)** | Electron (Chromium Bundled) | Native Shell (Swift / C# + WebView) |
| :--- | :--- | :--- | :--- |
| **Ukuran Installer** | **~12–18 MB** | ~120–180 MB | ~10 MB |
| **Konsumsi RAM Idle** | **~90–140 MB** | ~300–500 MB | ~150 MB |
| **Code Reuse dari Web** | **95% (`apps/web`)** | 95% | 90% (butuh 2 codebase native) |
| **Akses OS (SQLite, Multi-Window, Tray, Hotkey)** | **Penuh lewat Rust** | Penuh lewat Node | Maksimal (Acrylic/Liquid Glass) |
| **Trade-off Utama** | Menggunakan WebView2 (Win) & WKWebView (macOS), butuh QA lintas OS | Terlalu boros RAM untuk terminal multi-chart | Biaya maintenance 2–3 bahasa native tinggi |

### 2.2 Engine Charting: Lightweight Charts v5 vs Custom Canvas 2D

- **Mengapa `lightweight-charts` v5.3.0**:
  - Mendukung `chart.addSeries(SeriesType, options, paneIndex)` secara native sehingga sub-pane indikator (RSI, MACD, Stochastic, ATR) berbagi sinkronisasi sumbu waktu (*time scale*) presisi tinggi.
  - Menyediakan `series.update(bar)` inkremental tanpa menggambar ulang seluruh dataset.
  - Dikombinasikan dengan **Canvas 2D Overlay** khusus di `ChartPane` untuk 12 alat gambar teknikal (`trendline`, `fib`, `long_rr`, `rect`, dll.) menggunakan konversi koordinat resmi `timeToCoordinate` dan `priceToCoordinate`.

### 2.3 Backend Gateway & Core API: Pemisahan Rust + Hono

- **`services/market-gateway` (Rust + Axum 0.8 + Tokio)**: Khusus menangani aliran *tick* pasar frekuensi tinggi dan *fan-out* WebSocket (JSON / MessagePack biner) agar tidak terkena *garbage collection pause* saat menyiarkan ke ribuan trader bersamaan.
- **`services/core-api` (TypeScript + Hono v4 + Zod)**: Khusus menangani logika bisnis (CRUD Admin Matrix, resolusi entitlement bersama `@velochart/entitlements`, integrasi webhook Midtrans/Xendit/Stripe, dan SSE stream). Keuntungan terbesarnya adalah **100% kode `resolveUserEntitlements()` dipakai bersama** antara frontend React dan backend API tanpa duplikasi logika.

---

## 3. Token Desain Terminal (`@velochart/ui`)

Seluruh aplikasi (`apps/web` dan `apps/admin`) memakai sistem token warna dan tipografi yang seragam:

| Token | Nilai Hex / CSS | Peruntukan |
| :--- | :--- | :--- |
| `--color-canvas` | `#0B0E14` | Latar belakang utama canvas & chart |
| `--color-panel` | `#11151E` | Sidebar, toolbar, rail kanan, modal |
| `--color-elevated` | `#171C28` | Kartu metrik, dropdown, bar replay |
| `--color-hover` | `#1E2536` | State hover item daftar & tombol |
| `--color-bull` | `#10B981` | Candle naik, posisi Long, status Live/VIP |
| `--color-bear` | `#EF4444` | Candle turun, posisi Short, pembatasan |
| `--color-azure` | `#3B82F6` | Aksi utama, fokus pane, badge paket berbayar |
| `--color-amber` | `#F59E0B` | Custom timeframe, override, status warning |
| `--font-sans` | `Plus Jakarta Sans` | Label UI, navigasi, heading |
| `--font-mono` | `JetBrains Mono` (`tabular-nums`) | Harga OHLCV, persentase, timestamp, feature key |

---

## 4. Kepatuhan Lisensi Open-Source

- Kode inti **VeloChart** berlisensi **MIT** ([LICENSE](../LICENSE)).
- Komponen `@velochart/chart-core` menggunakan **TradingView Lightweight Charts™ v5** berlisensi **Apache License 2.0**, dengan atribusi resmi dicantumkan pada file [NOTICE](../NOTICE) di root repository.

---

**Sebelumnya:** [02 · Panduan Fitur Lengkap](./02-features.md) · **Selanjutnya:** [04 · Arsitektur Sistem End-to-End](./04-system-architecture.md) →
