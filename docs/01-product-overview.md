# 01 · Gambaran Produk, Positioning & Strategi Pasar

## 1. Masalah yang Diselesaikan VeloChart

Platform charting populer seperti TradingView memiliki mesin visualisasi yang matang, tetapi versi gratisnya membatasi alur kerja trader aktif secara agresif:
- Maksimal **2 indikator** per chart.
- Hanya **1 chart** per tab browser.
- Maksimal **3 alert harga** dan **tanpa dukungan webhook**.
- **Tidak ada Bar Replay intraday** pada timeframe menit/jam.
- Batas maksimal **30 objek gambar** dan **5.000 candle historis**, ditambah banner iklan yang mengganggu fokus.

**VeloChart** dirancang sejak Hari-1 untuk melampaui batasan tersebut di dua dimensi utama:
1. **Kecepatan & Ergonomi Terminal**: Pipeline *Zero-React-Re-render* dengan `lightweight-charts` v5, *command palette* (`Cmd+K` / `Ctrl+K`), dan aplikasi desktop Tauri v2 super ringan (`~90–140 MB` RAM idle).
2. **Kontrol Monetisasi Dinamis**: Seluruh limitasi dikendalikan oleh *Entitlement Engine* berbasis data (*data-driven*). Pada mode peluncuran (*Launch Mode*), seluruh fitur analisis dapat dibuka **100% gratis tanpa batas buatan**, dan kapan saja dapat dikonfigurasi lewat **Admin Control Plane** tanpa redeploy kode.

---

## 2. Perbandingan VeloChart vs TradingView Free

| Aspek | TradingView (Free) | VeloChart (Launch Mode) | VeloChart (Monetization Mode) |
| :--- | :--- | :--- | :--- |
| **Indikator per Chart** | Maks. 2 | **Unlimited (`-1`)** | Free `5` · Pro `25` · Elite `∞` |
| **Multi-Chart Layout** | 1 chart / tab | **Hingga `4×2` (8 pane)** | Free `2` · Pro `4` · Elite `8` |
| **Intraday Bar Replay** | Terbatas harian (`1D`) | **Semua timeframe (`1m+`)** | Free `1H+` · Pro/Elite `1m+` |
| **Custom Timeframe (`3m`, `45m`)** | Berbayar | **Gratis & Aktif** | Free `Off` · Pro/Elite `On` |
| **Drawing Tools per Simbol** | Maks. 30 objek | **Unlimited (`-1`)** | Free `50` · Pro/Elite `∞` |
| **Alert & Webhook (TG/Discord/JSON)** | Maks. 3 alert, tanpa webhook | **Unlimited + Full Webhook** | Free `10` (no hook) · Pro `100` · Elite `∞` |
| **Custom Scripting & Backtester** | Pine Script (terbatas) | **VeloScript IDE + Backtester** | Aktif di semua tier |
| **Iklan / Promo Pop-up** | Ada iklan | **0 Iklan** | Free `Ada` · Pro/Elite `0 Iklan` |
| **Aplikasi Desktop** | Electron (~300–500 MB RAM) | **Tauri v2 (~90–140 MB RAM)** | Multi-monitor pada Pro/Elite |

---

## 3. Target Pasar & Strategi Data Multi-Aset

VeloChart mendukung 4 kelas aset utama dengan pemisahan ketat antara **fitur aplikasi** (yang bebas limit buatan) dan **lisensi data bursa resmi** (yang membutuhkan biaya vendor per pengguna):

| Kelas Aset | Contoh Simbol | Sumber Data Tier Gratis | Sumber Data Tier Berbayar (Real-Time) | Flag Entitlement |
| :--- | :--- | :--- | :--- | :--- |
| **Crypto** | `BTCUSDT`, `ETHUSDT`, `SOLUSDT`, `BTCIDR` | WebSocket & REST publik **Binance, Bybit, OKX, Indodax** (**100% Real-Time Gratis**) | Aggregated multi-exchange depth, funding rate & liquidation stream | Selalu gratis (`true`) |
| **Forex & Metals** | `XAUUSD`, `EURUSD`, `GBPUSD`, `USDIDR` | Free tier aggregator (Twelve Data / FCS / AllTick) + delayed snapshot | Low-latency institutional feed / direct broker bridge (OANDA / MT5) | Dikelola gateway |
| **Saham Indonesia (IDX)** | `BBCA.JK`, `BBRI.JK`, `TLKM.JK`, `BMRI.JK` | Historical EOD & delayed 15-menit (public feed) | Lisensi feed real-time IDX resmi (BEI data partner / iTick) | `idx_realtime_feed` |
| **Saham Global (US)** | `NVDA`, `AAPL`, `TSLA`, `SPY` | Delayed 15-menit / IEX free feed | Real-time NASDAQ / NYSE consolidated tape | `us_realtime_feed` |

> **Prinsip Kepatuhan Data:** Fitur analisis (indikator, replay, drawing, VeloScript) gratis di Launch Mode, sementara feed real-time bursa saham resmi (`idx_realtime_feed`, `us_realtime_feed`) dipisahkan sebagai *boolean entitlement flag* agar biaya lisensi BEI/NASDAQ tetap sehat secara unit economics.

---

## 4. Target KPI Non-Fungsional

| Metrik Performa & Reliabilitas | Target Produksi | Mekanisme Pencapaian |
| :--- | :--- | :--- |
| **Desktop Cold Start** | `< 400 ms` | Shell Tauri v2 + snapshot awal dari SQLite lokal |
| **Cached Symbol Switch** | `< 30 ms` | `CandleRingCache` in-memory + SQLite / IndexedDB sebelum backfill jaringan |
| **Canvas Pan/Zoom Frame Rate** | `60–120 FPS` | Zero-React-Re-render tick pipe + kalkulasi indikator di Web Worker |
| **Memory Ceiling (Desktop 4-Chart)** | `< 260 MB` | Ring buffer dibatasi 100k bar + throttling pane off-screen |
| **Alert Trigger-to-Webhook Latency** | `< 50 ms` | Evaluator stateful in-memory di Rust (`alert-worker`) |
| **Entitlement Cache Hit Latency** | `< 3 ms` | Cache Redis (`entitlements:{userId}`) |
| **Entitlement Sync After Admin Edit** | `< 2 s` | Invalidasi Redis Pub/Sub -> push `entitlement.updated` via SSE/WS |

---

**Selanjutnya:** [02 · Panduan Fitur Lengkap](./02-features.md) →
