# 02 · Panduan Fitur Lengkap VeloChart

Dokumen ini merinci seluruh fitur terminal charting, indikator teknikal, bahasa scripting, replay, paper trading, alert, hingga kemampuan eksklusif aplikasi desktop Tauri v2.

---

## 1. Charting Engine (`@velochart/chart-core`)

VeloChart menggunakan **TradingView Lightweight Charts™ v5** (`lightweight-charts`) yang dibungkus oleh `ChartController` agar seluruh pembaruan *tick* berjalan langsung pada Canvas GPU tanpa memicu re-render React.

### 1.1 Tipe Chart yang Didukung (7 Tipe)

| Tipe Chart | ID Internal | Keterangan |
| :--- | :--- | :--- |
| **Candlestick** | `candlestick` | OHLC standar dengan body hijau (`#10B981`) dan merah (`#EF4444`) |
| **Hollow Candle** | `hollow` | Candle bull berongga (transparan dengan border `#10B981`) |
| **Heikin Ashi** | `heikin_ashi` | Ditransformasi otomatis lewat `toHeikinAshi()` untuk meredam noise tren |
| **OHLC Bar** | `bar` | Batang harga Open/High/Low/Close klasik |
| **Line** | `line` | Garis kontinu berbasis harga penutupan (`close`) |
| **Area** | `area` | Garis harga dengan gradien isi biru (`#3B82F6`) |
| **Baseline** | `baseline` | Area dua warna relatif terhadap titik tengah harga |

### 1.2 Multi-Pane Native & Custom Timeframe Builder

- **Multi-Pane Native**: Memisahkan chart harga utama (`pane 0`) dan sub-pane indikator osilator (`pane 1`, `pane 2`, dst.) dengan rasio tinggi fleksibel (`setStretchFactor`) dan garis pemisah yang dapat digeser (*drag-resize*).
- **Volume Terintegrasi**: Histogram volume dirender pada bagian bawah pane utama menggunakan skala tersembunyi (`priceScaleId: "volume"`).
- **Custom Timeframe Builder**: Selain timeframe standar (`1m`, `5m`, `15m`, `30m`, `1H`, `4H`, `1D`, `1W`), pengguna dapat memilih atau mengetikkan interval bebas seperti `2m`, `3m`, `7m`, `45m`, `2H`, `8H`. Fungsi `aggregateTimeframe()` menggabungkan candle resolusi `1m` secara otomatis di *Web Worker*.

---

## 2. Katalog Lengkap 27 Indikator Teknikal (`@velochart/indicators-wasm`)

Secara default pada *Launch Mode*, tidak ada batas jumlah indikator (`max_indicators_per_chart = -1`). Seluruh indikator dikalkulasi di luar main-thread React.

| # | ID | Nama Indikator | Kategori | Penempatan | Deskripsi & Parameter Default |
| :---: | :--- | :--- | :--- | :--- | :--- |
| 1 | `ema9` | Exponential Moving Average (9) | Trend | Overlay | EMA cepat untuk scalping momentum |
| 2 | `ema20` | Exponential Moving Average (20) | Trend | Overlay | EMA tren jangka pendek–menengah |
| 3 | `ema50` | Exponential Moving Average (50) | Trend | Overlay | Support/resistance dinamis menengah |
| 4 | `ema200` | Exponential Moving Average (200) | Trend | Overlay | Garis tren makro bull/bear |
| 5 | `sma20` | Simple Moving Average (20) | Trend | Overlay | Rata-rata sederhana 20 bar |
| 6 | `sma50` | Simple Moving Average (50) | Trend | Overlay | Rata-rata institusional 50 bar |
| 7 | `sma200` | Simple Moving Average (200) | Trend | Overlay | Baseline tren jangka panjang |
| 8 | `wma20` | Weighted Moving Average (20) | Trend | Overlay | Rata-rata berbobot linear |
| 9 | `vwap` | Session VWAP | Volume | Overlay | Volume-Weighted Average Price (reset harian UTC) |
| 10 | `bb` | Bollinger Bands (20, 2) | Volatility | Overlay | SMA 20 ± 2 standar deviasi |
| 11 | `supertrend` | Supertrend (10, 3) | Trend | Overlay | Trailing stop berbasis ATR (10, multiplier 3) |
| 12 | `ichimoku` | Ichimoku Cloud (9, 26, 52) | Trend | Overlay | Tenkan-sen, Kijun-sen, Senkou Span A & B |
| 13 | `psar` | Parabolic SAR (0.02, 0.2) | Trend | Overlay | Titik stop-and-reverse mengikuti akselerasi harga |
| 14 | `keltner` | Keltner Channel (20, 2) | Volatility | Overlay | EMA 20 ± 2 × ATR(10) |
| 15 | `donchian` | Donchian Channel (20) | Volatility | Overlay | Highest High & Lowest Low 20 bar |
| 16 | `vpvr` | Volume Profile Visible Range | Volume | Overlay | Histogram volume horizontal per rentang harga (24 bin) |
| 17 | `volume` | Volume Histogram | Volume | Sub-Pane | Pane terpisah khusus histogram volume terarah |
| 18 | `rsi` | Relative Strength Index (14) | Momentum | Sub-Pane | Osilator momentum Wilder (0–100) |
| 19 | `macd` | MACD (12, 26, 9) | Momentum | Sub-Pane | Garis MACD, Signal Line, dan Histogram |
| 20 | `stoch` | Stochastic (14, 3, 3) | Momentum | Sub-Pane | Garis `%K` dan `%D` |
| 21 | `cci` | Commodity Channel Index (20) | Momentum | Sub-Pane | Deviasi typical price dari rata-rata |
| 22 | `adx` | Average Directional Index (14) | Trend | Sub-Pane | Pengukur kekuatan tren (`0–100`) |
| 23 | `atr` | Average True Range (14) | Volatility | Sub-Pane | Pengukur volatilitas dalam unit harga |
| 24 | `obv` | On-Balance Volume | Volume | Sub-Pane | Akumulasi volume terarah |
| 25 | `mfi` | Money Flow Index (14) | Volume | Sub-Pane | RSI berbobot volume (`0–100`) |
| 26 | `willr` | Williams %R (14) | Momentum | Sub-Pane | Osilator overbought/oversold (`-100` s.d. `0`) |
| 27 | `roc` | Rate of Change (12) | Momentum | Sub-Pane | Kecepatan perubahan harga dalam persen |

---

## 3. VeloScript IDE & Strategy Backtester

**VeloScript** adalah lingkungan scripting bawaan bergaya Pine Script yang dieksekusi di sandbox terisolasi (`runVeloScriptBacktest`).

### 3.1 API Helper Tersedia

| API / Variabel | Fungsi | Contoh Penggunaan |
| :--- | :--- | :--- |
| `bars`, `open`, `high`, `low`, `close`, `volume` | Array data OHLCV pada simbol & timeframe aktif | `close[i] > open[i]` |
| `ta.ema(src, period)` / `ta.sma(src, period)` | Hitung EMA / SMA dari array harga | `const fast = ta.ema(close, 20)` |
| `ta.rsi(period)` / `ta.atr(period)` | Hitung RSI atau ATR langsung dari `bars` | `const r = ta.rsi(14)` |
| `ta.macd(fast, slow, sig)` | Mengembalikan `{ macd, signal, hist }` | `const m = ta.macd(12, 26, 9)` |
| `ta.bb(period, mult)` | Mengembalikan `{ upper, middle, lower }` | `const b = ta.bb(20, 2)` |
| `ta.crossover(a, b, i)` / `ta.crossunder(a, b, i)` | Deteksi perpotongan naik / turun antar seri pada indeks `i` | `if (ta.crossover(fast, slow, i))` |
| `ta.highest(src, period, i)` / `ta.lowest(...)` | Nilai tertinggi / terendah dalam window | `ta.highest(high, 20, i)` |
| `plot(label, series, { color, lineWidth })` | Menggambar garis hasil kalkulasi | `plot("EMA 20", fast, { color: "#38BDF8" })` |
| `strategy.entry(side, i, reason)` | Membuka posisi `LONG` atau `SHORT` pada bar `i` | `strategy.entry("LONG", i, "Golden Cross")` |
| `strategy.close(i, reason)` | Menutup posisi aktif pada bar `i` | `strategy.close(i, "Take Profit")` |

### 3.2 Contoh Strategi & Output Metrik Backtest

```js
// Strategi EMA 20/50 Crossover di VeloScript
const fast = ta.ema(close, 20);
const slow = ta.ema(close, 50);

plot("EMA 20", fast, { color: "#38BDF8" });
plot("EMA 50", slow, { color: "#F59E0B" });

for (let i = 1; i < bars.length; i++) {
  if (ta.crossover(fast, slow, i)) {
    strategy.entry("LONG", i, "Golden Cross");
  } else if (ta.crossunder(fast, slow, i)) {
    strategy.close(i, "Death Cross");
  }
}
```

Output yang dihasilkan meliputi: **Net Profit (\$ & %)**, **Sharpe Ratio**, **Avg Trade %**, **Win Rate %**, **Profit Factor**, **Max Drawdown %**, **Total Trades**, grafik **SVG Equity Curve**, serta **tabel riwayat trade**.

### 3.3 Plot Signals, EMA Optimizer & Tear Sheet
- **Plot Markers di Chart**: Tombol **"Plot Markers"** mengirim sinyal *entry/exit* VeloScript langsung ke candlestick chart via `createSeriesMarkers` Lightweight Charts v5.
- **EMA Parameter Optimizer (`optimizeEmaCross`)**: Grid search otomatis kombinasi *fast/slow EMA* terhadap data bar aktif untuk menemukan parameter paling menguntungkan secara objektif.
- **Copy Tear Sheet Markdown**: Salin ringkasan metrik strategi siap tempel ke Discord/Telegram/Jurnal.

---

## 4. Multi-Chart Workspace, Templates & Cloud Sync

- **Grid Layout**: `1×1`, `2×1`, `1×2`, `2×2`, `3×2`, `4×2` (maksimal 8 pane aktif bersamaan).
- **Pro Workspace Templates & Saved Workspaces**: Preset 1-klik seperti **IDX Blue-Chip Banks (2×2)**, **BTC Multi-Timeframe Scalp (2×2)**, dan **Macro Gold + FX + US Tech (2×2)**, ditambah penyimpanan layout kustom ke cloud/lokal (`POST /api/workspaces`).
- **Shareable Workspace URL (`#vc=...`)**: Tombol **Share** menghasilkan tautan ber-hash konfigurasi layout, simbol, timeframe, dan indikator yang otomatis terhidrasi saat dibuka ulang (`hydrateFromShareHash`).
- **Opsi Sinkronisasi Independen** (menu **Sync** di Top Toolbar):
  - **Sync Crosshair**: Menggerakkan garis silang waktu & harga di seluruh pane secara serentak melalui `MultiChartSyncBus` (dengan *loop guard* anti-rekursi).
  - **Sync Symbol**: Mengganti simbol di seluruh pane sekaligus.
  - **Sync Interval**: Mengganti timeframe di seluruh pane sekaligus.
  - **Sync Drawings**: Gambar yang dibuat pada simbol tertentu otomatis tampil di setiap pane yang memuat simbol tersebut.

---

## 5. Drawing Tools, Smart R:R Position Sizer & Branded Snapshot (12 Tools)

| Tool | Tipe | Interaksi |
| :--- | :--- | :--- |
| **Crosshair** | `crosshair` | Inspeksi OHLCV presisi, zoom, dan pan |
| **Trendline** | `trendline` | Garis tren 2 titik |
| **Ray** | `ray` | Sinar memanjang ke kanan dari titik kedua |
| **Extended Line** | `extended` | Garis memanjang dua arah |
| **Horizontal Line** | `hline` | Level support/resistance horizontal + label harga |
| **Vertical Line** | `vline` | Penanda waktu vertikal putus-putus |
| **Parallel Channel** | `channel` | Kanal tren sejajar dengan isian semi-transparan |
| **Fib Retracement** | `fib` | Level `0`, `0.236`, `0.382`, `0.500`, `0.618`, `0.786`, `1.000` + label harga |
| **Supply/Demand Box** | `rect` | Persegi panjang zona likuiditas |
| **Long / Short R:R Tool** | `long_rr` / `short_rr` | Kotak Risk:Reward (TP hijau + SL merah) + kalkulasi ukuran posisi (`calculatePositionSize`: unit Crypto & **lot saham BEI @100 lembar**) |
| **Price Ruler** | `ruler` | Pengukur persentase perubahan harga antar 2 titik |
| **Text Callout** | `callout` | Anotasi teks langsung di atas chart |

- **Smart R:R Position Sizer Popover**: Saat memilih `long_rr` atau `short_rr` di rail kiri, trader dapat mengatur **Account Size (\$)**, **Risk (%)**, dan **Target R:R**; estimasi risiko & ukuran posisi langsung dirender di atas kotak TP/SL chart.
- **Branded Chart Snapshot PNG (`Ctrl+Shift+S` / Tombol Kamera)**: Mengambil tangkapan canvas via `takeScreenshot` dan menggabungkan *drawing overlay* + *watermark VeloChart* siap unduh sebagai `.png`.
- **Magnet Mode**: Ketika aktif, koordinat klik gambar otomatis melakukan *snap* ke harga **Open, High, Low, atau Close** candle terdekat (`snapPriceToCandleMagnet`).
- **Object Tree**: Panel kanan tab **Objects** memungkinkan **Show/Hide**, **Lock/Unlock**, dan **Delete** per objek atau hapus massal per simbol.

---

## 6. Intraday Bar Replay & Prop-Firm Challenge Mode

- **Bar Replay Intraday**: Berjalan pada semua timeframe (termasuk `1m`, `5m`, `15m`, `1H` — sesuai entitlement `bar_replay_min_timeframe`).
- **Kontrol Replay**: Slider **Jump to Bar**, **Play / Pause**, **Step +1 Bar**, dan pengatur kecepatan **`0.5×`**, **`1×`**, **`3×`**, **`5×`**, **`10×`**.
- **Paper Trading & Prop-Firm Exam Mode**:
  - Tombol eksekusi cepat **Buy Long**, **Sell Short**, dan **Close** selama replay atau live chart berjalan.
  - Mode evaluasi **Prop Challenge (\$100k)** memantau target profit **+8%**, batas maksimum *drawdown* **6%**, serta status kelulusan real-time (**ACTIVE / PASSED / BREACHED**).
  - **Export PNG Score Card**: Mengunduh kartu skor prop-firm/paper trading beresolusi tinggi dengan merek VeloChart untuk dibagikan ke media sosial.
  - **Export Jurnal CSV**: Menghasilkan file `velochart-paper-journal-<SYMBOL>.csv` dengan kolom `id, symbol, side, entryPrice, exitPrice, pnlUsd, pnlPct, closedAt`.

---

## 7. Alert Engine & Bot Trading Webhook Templates

- **Tipe Kondisi**: `Price Crossing Up`, `Price Crossing Down`, `EMA 20 / 50 Golden Cross`, `RSI(14) Oversold < 30`, dan `Trendline / Box Crossing`.
- **Template Payload Bot Siap Pakai** (`BotTemplate` di Rust Worker & Core API):
  - **3Commas DCA / Signal Bot** (`action: "start_deal"`, parameter `tpPct` & `slPct`)
  - **Cornix Auto-Trade** (`signal_type`, `entry_zone`, `take_profits`, `stop_loss`)
  - **Telegram VIP Channel** (Markdown lengkap Entry / TP / SL)
  - **Discord Rich Embed Webhook**
  - **Standard JSON Webhook** (`POST` JSON payload untuk integrasi bot kustom)
  - **Browser / OS Push Notification**
- **Send Test Webhook (`POST /api/alerts/test-webhook`)**: Pengujian langsung dari modal alert dengan *live rendered preview* sebelum aturan disimpan.
- Evaluator stateful (`services/alert-worker`) berbasis Rust mengevaluasi kondisi *edge-crossing* in-memory dengan anggaran latensi **`< 50 ms`**.

---

## 8. Watchlist, Technical Signal Screener, Order Book (DOM) & Pintasan

- **Multi-Market Watchlist & Delayed Data Upgrade Trigger**: Filter kelas aset (`All`, `Crypto`, `Forex`, `IDX`, `US`), penanda warna (*color tags*: merah, kuning, hijau, biru), pengurutan berdasarkan `% Change` atau `Volume`, serta **Export `.json`**. Simbol IDX & US yang tertunda 15 menit menampilkan pill **`DELAYED 15m · Unlock Live →`** di header pane sebagai pemicu pembelian **Real-Time Pass** 1-klik.
- **Live Technical Signal Screener (Tab `Screener`)**: Memindai seluruh daftar instrumen di `SYMBOL_CATALOG` secara berkala (`scanSymbolSignals()`) dengan filter instan **All**, **RSI <30**, **Golden Cross**, **Supertrend ↑**, **Vol Spike (>=1.8x)**, dan **RSI >70** — klik baris hasil untuk langsung berpindah chart.
- **Order Book (DOM) & Trade Tape**: Menampilkan 7 level Bid/Ask beserta kumulatif ukuran dan harga eksekusi terakhir.
- **Pintasan Keyboard (Keyboard-First UX)**:

| Shortcut | Konteks | Aksi |
| :--- | :--- | :--- |
| `Cmd + K` / `Ctrl + K` | Terminal Web & Desktop | Buka **Command Palette** (cari simbol, custom TF, layout, replay, VeloScript) |
| `Ctrl + Shift + S` / `Cmd + Shift + S` | Terminal Web & Desktop | Ekspor **Branded Chart Snapshot (.png)** dari pane aktif |
| `Escape` | Semua Modal / Drawer | Tutup modal atau drawer yang sedang terbuka |
| `Ctrl + Shift + V` | Desktop App (Global) | Munculkan/fokuskan jendela VeloChart dari aplikasi mana pun |

---

## 9. Fitur Eksklusif Desktop App (Tauri v2) & Browser Bridge

Aplikasi Desktop (`apps/desktop`) berbagi 95% kode UI Web serta terhubung ke tombol kontrol native via [`desktopBridge.ts`](../apps/web/src/services/desktopBridge.ts):
1. **Local-First SQLite Cache (`cache.rs` + tombol `Offline`)**: Menyimpan hingga **100.000+ candle per simbol** dalam mode WAL (atau fallback browser storage di PWA) sehingga *offline Bar Replay* dan perpindahan simbol selesai **`< 30 ms`**.
2. **Multi-Monitor Detachable Windows (`detach_chart_window` + tombol `Detach`)**: Membuka chart simbol ke jendela OS terpisah untuk monitor kedua/ketiga (atau popup window di web) yang tetap tersinkronisasi lewat event bus `velochart://sync`.
3. **System Tray, Status Bar Runtime & Native Notification**: Status Bar mendeteksi runtime **Tauri v2 Desktop · Local SQLite**, tetap berjaga di *system tray* dengan penggunaan RAM idle `~90–140 MB`, serta mengirimkan notifikasi native via `tauri-plugin-notification`.
4. **Global Hotkey (`Ctrl+Shift+V`)**: Akses instan ke terminal kapan saja.

---

**Sebelumnya:** [01 · Gambaran Produk](./01-product-overview.md) · **Selanjutnya:** [03 · Tech Stack & Keputusan Teknis](./03-tech-stack.md) →
