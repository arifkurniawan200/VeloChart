# Product Requirements Document (PRD) — VeloChart

**Codename:** VeloChart  
**Version:** 1.0 (Blueprint Ready for Execution)  
**Target Platforms:** Web App (PWA) & Native-Feel Desktop App (Windows, macOS, Linux via Tauri v2)  
**Target Markets:** Crypto, Forex & Metals, Saham Indonesia (IDX), & Saham Global (US Equities)

---

## 1. Executive Summary & Positioning

TradingView memiliki mesin charting yang kuat, namun versi gratisnya kini sangat membatasi produktivitas trader modern: maksimal 2 indikator, 1 chart per tab, 3 price alert tanpa webhook, tidak ada Bar Replay intraday, batas 30 gambar, batas 5.000 candle historis, serta iklan yang mengganggu.

**VeloChart** dibangun untuk melampaui TradingView dari sisi **performa rendering**, **ergonomi workflow**, dan **fleksibilitas bisnis**:
- **Lebih Cepat dari TradingView**: Render 60–120 FPS mulus tanpa UI freeze, *cold start* `< 400 ms` (Desktop), perpindahan simbol dari cache `< 30 ms`, dan **0 re-render React** pada setiap WebSocket *tick* harga.
- **Keyboard-First UX**: Command Palette (`Cmd+K` / `Ctrl+K`) untuk pindah simbol, ganti timeframe, pasang indikator, atau eksekusi *paper trade* tanpa melepas keyboard.
- **Dual-Platform Nyaman**: Satu pengalaman seragam antara **Web Browser** dan **Desktop App** (dengan fitur ekstra di Desktop: cache SQLite lokal untuk *offline replay*, *multi-monitor detachable windows*, dan *system tray alert*).
- **Dynamic Monetization & Entitlement Control Plane**: Sejak Hari-1 arsitektur dibangun dengan *feature-gating* dinamis—saat ini bisa dibuka **100% gratis & unlimited** untuk pengguna awal/komunitas, dan kapan saja dapat diatur lewat **Admin Dashboard** (mana fitur gratis/berbayar, siapa dapat akses VIP gratis, siapa mendapat diskon, hingga limitasi khusus per-user).

---

## 2. Target Markets & Market Data Strategy

| Kelas Aset | Contoh Simbol | Sumber Data Tier Gratis | Sumber Data Tier Berbayar (Real-Time) |
| :--- | :--- | :--- | :--- |
| **Crypto** | `BTCUSDT`, `ETHUSDT`, `SOLUSDT`, `BTC/IDR` | WebSocket & REST publik **Binance, Bybit, OKX, Indodax** (**100% Real-Time Gratis**) | Aggregated multi-exchange depth, funding rate & liquidation stream |
| **Forex & Metals** | `XAUUSD`, `EURUSD`, `GBPUSD`, `USDIDR` | Free tier aggregator (Twelve Data / FCS / AllTick) + delayed snapshot | Low-latency institutional feed / direct broker bridge (OANDA / MT5) |
| **Saham Indonesia (IDX)** | `BBCA.JK`, `BBRI.JK`, `TLKM.JK`, `BMRI.JK` | Historical EOD & delayed 15-menit (Yahoo Finance / public feed) | Lisensi feed real-time IDX resmi (via vendor resmi iTick / BEI data partner) |
| **Saham US & Global** | `NVDA`, `AAPL`, `TSLA`, `SPY` | Delayed 15-menit / IEX free feed | Real-time NASDAQ/NYSE consolidated tape |

> **Catatan Kepatuhan Data:** Fitur aplikasi (indikator, replay, layout, drawing, script) **100% bebas limit buatan** kecuali diatur oleh Admin. Untuk data bursa saham resmi (IDX/US), feed *real-time* dipisahkan sebagai *entitlement flag* (`idx_realtime_feed`, `us_realtime_feed`) agar biaya lisensi bursa tertutup secara sehat saat monetisasi aktif.

---

## 3. Platform Requirements (Web & Desktop Parity)

### 3.1 Shared Core Capabilities (Web + Desktop)
- Responsive Workspace layout dengan panel yang bisa di-collapse/resize.
- Sinkronisasi *cloud* untuk Watchlist, Saved Layouts, Drawing Tools, Custom Scripts, dan Active Alerts.
- PWA offline shell untuk akses cepat di browser modern.

### 3.2 Desktop App Exclusive Superpowers (Tauri v2)
- **Local-First SQLite Candle Cache**: Menyimpan hingga 100.000+ candle per simbol secara lokal agar *Bar Replay* dan perpindahan timeframe berjalan instan bahkan saat koneksi lambat.
- **Multi-Monitor Detachable Chart Windows**: Tarik pane chart ke monitor kedua/ketiga sebagai *independent OS window* yang tetap tersinkronisasi simbol/crosshair-nya.
- **System Tray & Background Alert Watcher**: Aplikasi tetap menjaga koneksi alert di *background* dengan penggunaan RAM minimal dan notifikasi OS native.
- **Global Hotkey (`Alt+Space` / `Ctrl+Shift+V`)**: Memunculkan *Quick Chart / Watchlist Overlay* kapan saja.

---

## 4. Core Functional Modules & Acceptance Criteria

### 4.1 Charting Engine
- **Tipe Chart**: Candlestick, Hollow Candle, Heikin Ashi, Bar (OHLC), Line, Area, Baseline.
- **Multi-Pane Native**: Chart utama + sub-pane indikator independen (Volume, RSI, MACD, Stochastic, ATR) dengan pembatas pane yang bisa di-drag.
- **Custom Timeframe Builder**: Selain timeframe standar (`1m`, `5m`, `15m`, `30m`, `1H`, `4H`, `1D`, `1W`), user dapat membuat interval bebas (`2m`, `3m`, `7m`, `45m`, `2H`, `8H`) via agregasi candle di Web Worker.
- **Acceptance Criteria**:
  - Zoom/pan 10.000 candle tetap stabil di `>= 60 FPS`.
  - Switch timeframe atau simbol dari cache selesai `< 30 ms`.

### 4.2 Unlimited Indicators & Custom Script Engine
- **Built-in Library (25+ Indikator)**: EMA, SMA, WMA, VWAP, Bollinger Bands, Supertrend, Ichimoku Cloud, Parabolic SAR, Volume, VPVR (Volume Profile Visible Range), RSI, MACD, Stochastic, CCI, ADX, ATR, OBV.
- **Zero Artificial Cap by Default**: User dapat memasang 5, 10, atau 20+ indikator sekaligus (dibatasi hanya oleh `max_indicators_per_chart` di Entitlement).
- **VeloScript (TypeScript / WASM Sandbox)**:
  - Editor kode bawaan dengan autocomplete, error inline, dan live hot-reload ke chart.
  - Menyediakan helper bergaya Pine (`ta.ema`, `ta.rsi`, `ta.crossover`, `plot`, `strategy.entry`) yang dieksekusi di Web Worker terisolasi.
  - **Strategy Backtester**: Menghasilkan Equity Curve, Net Profit, Win Rate %, Profit Factor, Max Drawdown %, dan tabel daftar *entry/exit* di chart.

### 4.3 Multi-Chart Workspace
- Preset grid: `1×1`, `2×1`, `1×2`, `2×2`, `3×2`, `4×2`.
- Toggle sinkronisasi antar pane: **Sync Crosshair**, **Sync Symbol**, **Sync Interval**, dan **Sync Drawings**.

### 4.4 Drawing Tools & Object Tree
- **Tools**: Crosshair, Trendline, Ray, Extended Line, Horizontal Line, Vertical Line, Parallel Channel, Fib Retracement, Rectangle / Supply-Demand Box, **Long/Short Position Risk-Reward Tool** (menghitung rasio R:R, jarak SL/TP otomatis), Brush/Highlighter, Text Callout, Price Ruler.
- **Magnet Mode**: Snap akurat ke Open, High, Low, Close candle terdekat.
- **Object Tree**: Panel daftar semua gambar di simbol aktif untuk show/hide, lock, ubah warna, atau hapus massal.

### 4.5 Intraday Bar Replay & Paper Trading Simulator
- Berjalan di **semua timeframe (termasuk `1m`, `5m`, `15m`, `1H`)**.
- Kontrol: **Jump to Date/Candle**, **Play / Pause**, **Step +1 Bar**, **Speed (`0.5×`, `1×`, `3×`, `5×`, `10×`)**.
- **Paper Trading Panel**: Market/Limit Buy & Sell selama replay berlangsung, tracking posisi aktif, Unrealized/Realized PnL, Winrate sesi, dan ekspor jurnal CSV.

### 4.6 Alert & Webhook Engine
- **Kondisi Trigger**: Price Crossing/Greater/Less, Indicator Crossing (mis. `EMA 20` cross `EMA 50` atau `RSI < 30`), dan Trendline/Box Crossing.
- **Delivery Channels**: Browser/OS Desktop Notification, Custom Audio Chime, **Telegram Bot**, **Discord Webhook**, dan **Custom JSON Webhook** (untuk integrasi bot trading).

### 4.7 Watchlists, Screener & Order Book
- Unlimited Watchlist dengan *color tags* (Merah, Kuning, Hijau, Biru), sorting berdasarkan `% Change` / `Volume`, serta Import/Export `.csv`/`.json`.
- **Live Order Book (DOM) & Trade Tape** untuk aset Crypto yang menyediakan WebSocket depth publik.
- **`Cmd+K` / `Ctrl+K` Command Palette** untuk navigasi instan ke simbol, indikator, layout, atau action apa pun.

---

## 5. Monetization, Dynamic Feature-Gating & Admin Control Plane

Sistem monetisasi dirancang **100% data-driven** agar owner bisnis dapat mengubah strategi gratis vs berbayar tanpa *deploy* ulang kode aplikasi.

### 5.1 Deterministic Entitlement Resolution Priority
Setiap kali aplikasi mengecek hak akses user terhadap suatu fitur (`resolveEntitlement(userId, featureKey)`), backend dan client mengikuti urutan prioritas ketat berikut (dari tertinggi ke terendah):

1. **Per-User Feature Override (`user_entitlement_overrides`)** — *Prioritas Tertinggi*  
   Bisa **membuka fitur lebih besar** (contoh: user beta tester diberi unlimited indikator) ATAU **membatasi user tertentu** (contoh: batasi 1 chart / throttle webhook karena abuse). Mendukung tanggal kadaluarsa (`expires_at`) dan catatan alasan (`reason`).
2. **VIP / Comped Grant (`subscriptions.grant_type = 'comped'`)**  
   Admin dapat memberikan akses **100% gratis** ke tier `Pro` atau `Elite` untuk user tertentu (komunitas, partner, reviewer, atau teman) secara permanen (*lifetime*) maupun berjangka (*30/90/365 hari*).
3. **Active Paid Subscription Plan (`plan_features`)**  
   Hak akses mengikuti paket langganan aktif user (ditambah potongan harga/diskon jika user memiliki `user_discount` atau menukarkan `promo_code`).
4. **Global Free Tier Default** — *Fallback Terakhir*  
   Jika user tidak login atau berada di paket Free tanpa override.

### 5.2 Complete Feature Catalog Matrix

| `feature_key` | Type | Launch Mode (Saat Ini) | Free Tier (Saat Monetisasi) | Pro ($12/bln) | Elite ($29/bln) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `max_indicators_per_chart` | `int` (`-1` = unlimited) | `-1` (Unlimited) | `5` | `25` | `-1` (Unlimited) |
| `max_charts_per_layout` | `int` | `8` | `2` | `4` | `8` |
| `max_drawings_per_symbol` | `int` (`-1` = unlimited) | `-1` (Unlimited) | `50` | `-1` | `-1` |
| `historical_bars_limit` | `int` (`-1` = unlimited) | `-1` | `10000` | `50000` | `-1` |
| `bar_replay_min_timeframe` | `enum` (`1m`/`1H`/`1D`) | `1m` (All Intraday) | `1H` | `1m` | `1m` |
| `custom_timeframes_enabled` | `bool` | `true` | `false` | `true` | `true` |
| `custom_scripts_enabled` | `bool` | `true` | `true` (read/run) | `true` (full IDE) | `true` (full IDE + backtest) |
| `max_active_alerts` | `int` (`-1` = unlimited) | `-1` | `10` | `100` | `-1` |
| `webhooks_enabled` | `bool` | `true` | `false` | `true` | `true` |
| `idx_realtime_feed` | `bool` | `false` (delayed) | `false` (delayed) | `false` (add-on) | `true` |
| `us_realtime_feed` | `bool` | `false` (delayed) | `false` (delayed) | `false` (add-on) | `true` |
| `desktop_multi_monitor` | `bool` | `true` | `false` | `true` | `true` |
| `ads_disabled` | `bool` | `true` | `false` | `true` | `true` |

### 5.3 Admin Dashboard Requirements
1. **Plan & Feature Matrix Editor**:
   - Ubah nilai fitur (toggle boolean atau angka limit) untuk setiap tier langsung dari UI.
   - Tombol **"Publish to Edge Cache"** melakukan invalidasi Redis dan menyiarkan update via WebSocket ke seluruh sesi aktif dalam `< 2 detik`.
2. **User Access, Comped VIP & Override Console**:
   - Cari user berdasarkan nama, email, atau User ID.
   - Beri akses **Gratis VIP (Comped)** ke tier mana pun (Lifetime atau N hari).
   - Beri **Diskon Personal** (`%` atau nominal tetap IDR/USD) yang otomatis terpotong saat checkout/renewal.
   - Tambah/cabut **Feature Override per-user** dengan *live JSON preview* hasil akhir resolusi entitlement.
3. **Promo Code & Referral Manager**:
   - Buat kode kupon (mis. `EARLYBIRD50`, `IDXTRADER`), atur persentase diskon, kuota maksimal penggunaan, durasi berlaku, dan target paket.
4. **Payment Gateway Integration**:
   - **Indonesia**: Midtrans / Xendit (QRIS, Virtual Account BCA/Mandiri/BRI/BNI, GoPay, OVO, Dana).
   - **Global**: Stripe / Paddle (Kartu Kredit, Apple Pay, pajak otomatis).
5. **Immutable Admin Audit Log**:
   - Mencatat setiap perubahan harga, perubahan feature matrix, pemberian VIP gratis, dan override user lengkap dengan timestamp, admin actor, nilai sebelum, nilai sesudah, dan alasan.

---

## 6. Phased Execution Roadmap

- **Phase 1 — Core Terminal MVP (Minggu 1–4)**:
  - Monorepo setup, `lightweight-charts` v5 multi-pane, feed Crypto real-time (Binance/Indodax WS), 10+ indikator inti, drawing tools utama, `Cmd+K` palette, local persistence, Tauri v2 Desktop build.
- **Phase 2 — Pro Analysis & Replay (Minggu 5–8)**:
  - Multi-chart sync (`2×2` / `4×2`), Intraday Bar Replay + Paper Trading simulator, Custom Timeframes, VeloScript WASM/Worker IDE + Strategy Backtester, Alert & Telegram/Discord Webhook engine.
- **Phase 3 — Multi-Asset & Control Plane (Minggu 9–12)**:
  - Integrasi feed Forex & Saham IDX/US (delayed + real-time gate), PostgreSQL Entitlement Engine + Redis Cache, Admin Monetization Dashboard lengkap, integrasi pembayaran Midtrans/Xendit & Stripe.
- **Phase 4 — Scale & Polish (Minggu 13+)**:
  - Multi-monitor detachable desktop windows, Order Book DOM, Screener multi-market, stress test 100k concurrent WebSocket clients.

---

## 7. Non-Functional KPIs
- **Desktop Cold Start**: `< 400 ms`
- **Cached Symbol Switch**: `< 30 ms`
- **Canvas Pan/Zoom Frame Rate**: `>= 60 FPS` (target `120 FPS` di layar 120Hz)
- **Alert Trigger-to-Webhook Latency**: `< 50 ms`
- **Entitlement Cache Hit Latency**: `< 3 ms` (Redis)
