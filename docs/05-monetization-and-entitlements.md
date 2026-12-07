# 05 · Sistem Monetisasi & Dynamic Feature-Gating

Sistem monetisasi VeloChart dibangun **100% data-driven** melalui paket bersama `@velochart/entitlements` dan **Admin Control Plane** (`apps/admin`). Pemilik bisnis dapat mengubah batasan fitur, membuka akses gratis seluruh fitur (*Launch Mode*), memberikan VIP gratis (*Comped*), memberi diskon personal, hingga membatasi user yang menyalahgunakan sistem tanpa melakukan *redeploy* aplikasi.

---

## 1. Resolusi Prioritas Entitlement 4 Lapis

Setiap kali klien atau backend memanggil `resolveUserEntitlements(input)` atau `resolveEntitlement(input, featureKey)`, sistem mengevaluasi prioritas deterministik berikut dari tertinggi ke terendah:

```mermaid
flowchart TD
    Q["resolveEntitlement(userId, featureKey)"] --> L1{"1. Ada Per-User Override<br/>yang masih aktif?"}
    L1 -- "Ya (Belum Expired)" --> R1["Pakai nilai Override<br/>(Bisa Upgrade ATAU Pembatasan)<br/>source: override"]
    L1 -- "Tidak" --> L2{"2. Ada Grant VIP Comped<br/>aktif (100% Gratis)?"}
    L2 -- "Ya" --> R2["Pakai matriks Plan VIP<br/>(Pro / Elite)<br/>source: comped_vip"]
    L2 -- "Tidak" --> L3{"3. Ada Langganan Berbayar<br/>/ Trial aktif?"}
    L3 -- "Ya" --> R3["Pakai matriks Plan Aktif<br/>(Pro / Elite)<br/>source: paid_plan"]
    L3 -- "Tidak" --> R4["Fallback: Matriks Global Free Tier<br/>source: free_default"]
```

### Keunggulan Desain Ini
1. **Fleksibilitas Upgrade & Pembatasan (Throttle)**: Per-User Override berada di urutan tertinggi sehingga admin bisa membuka akses khusus (contoh: `idx_realtime_feed = true` untuk Beta Tester) **sekaligus** membatasi user yang melanggar aturan (contoh: `max_indicators_per_chart = 1` dan `webhooks_enabled = false` untuk akun bot abuse).
2. **Kedaluwarsa Otomatis (`expiresAt`)**: Override dan VIP berjangka (30/90/365 hari) otomatis gugur begitu melewati `expiresAt` tanpa perlu cron manual.
3. **Provenance Trace**: Setiap fitur mengembalikan asal keputusannya (`override`, `comped_vip`, `paid_plan`, `free_default`) agar mudah diaudit di Live JSON Preview.

---

## 2. Matriks Lengkap 13 Feature Key Kanonikal

Seluruh sistem (`@velochart/entitlements`, `infra/db/002_seed_launch_mode.sql`, `services/core-api`, `apps/admin`, `apps/web`) berbagi 13 kunci fitur berikut:

| `feature_key` | Tipe | Launch Mode (Saat Ini) | Free Tier (Monetisasi) | Pro (`$12` / `Rp199rb`) | Elite (`$29` / `Rp479rb`) |
| :--- | :--- | :---: | :---: | :---: | :---: |
| `max_indicators_per_chart` | `integer` (`-1` = ∞) | **`-1` (∞)** | `5` | `25` | **`-1` (∞)** |
| `max_charts_per_layout` | `integer` | **`8`** | `2` | `4` | **`8`** |
| `max_drawings_per_symbol` | `integer` (`-1` = ∞) | **`-1` (∞)** | `50` | **`-1` (∞)** | **`-1` (∞)** |
| `historical_bars_limit` | `integer` (`-1` = ∞) | **`-1` (∞)** | `10.000` | `50.000` | **`-1` (∞)** |
| `bar_replay_min_timeframe` | `enum` (`1m`/`1H`/`1D`) | **`1m` (Intraday)** | `1H` | **`1m`** | **`1m`** |
| `custom_timeframes_enabled` | `boolean` | **`true`** | `false` | **`true`** | **`true`** |
| `custom_scripts_enabled` | `boolean` | **`true`** | `true` | **`true`** | **`true`** |
| `max_active_alerts` | `integer` (`-1` = ∞) | **`-1` (∞)** | `10` | `100` | **`-1` (∞)** |
| `webhooks_enabled` | `boolean` | **`true`** | `false` | **`true`** | **`true`** |
| `idx_realtime_feed` | `boolean` | `false` (delayed) | `false` | `false` (add-on) | **`true`** |
| `us_realtime_feed` | `boolean` | `false` (delayed) | `false` | `false` (add-on) | **`true`** |
| `desktop_multi_monitor` | `boolean` | **`true`** | `false` | **`true`** | **`true`** |
| `ads_disabled` | `boolean` | **`true`** | `false` | **`true`** | **`true`** |

---

## 3. Contoh Hasil Resolusi JSON

### Contoh A — Paid Pro + Beta Override (`nadia@alpha.co`)
Nadia berlangganan paket **Pro**, memiliki diskon personal **50%**, serta menerima 2 override khusus (`max_indicators_per_chart = -1` dan `idx_realtime_feed = true`):

```json
{
  "userId": "u2",
  "effectivePlan": "pro",
  "grantType": "paid",
  "entitlements": {
    "max_indicators_per_chart": -1,
    "max_charts_per_layout": 4,
    "idx_realtime_feed": true,
    "bar_replay_min_timeframe": "1m",
    "webhooks_enabled": true
  },
  "provenance": {
    "max_indicators_per_chart": "override",
    "max_charts_per_layout": "paid_plan",
    "idx_realtime_feed": "override"
  },
  "overridesApplied": ["max_indicators_per_chart", "idx_realtime_feed"],
  "activeDiscount": { "discountType": "percent", "discountValue": 50 }
}
```

### Contoh B — Abuse Restriction Override (`bima@bot.dev`)
Meskipun berada di paket apapun, override pembatasan memastikan akun dibatasi ketat:

```json
{
  "userId": "u6",
  "effectivePlan": "free",
  "grantType": "free",
  "entitlements": {
    "max_indicators_per_chart": 1,
    "webhooks_enabled": false
  },
  "provenance": {
    "max_indicators_per_chart": "override",
    "webhooks_enabled": "override"
  }
}
```

---

## 4. Admin Control Plane (`apps/admin`)

Admin Dashboard menyediakan 5 modul utama di port `5174`:
1. **Feature Matrix & Plans**:
   - Edit nilai limit atau switch boolean seluruh 13 fitur per paket (`Free`, `Pro`, `Elite`).
   - Switch 1-klik antara **Launch Mode (Free ∞)** dan **Monetization Mode**.
   - Tombol **"Publish Matrix to Edge Cache"** menginvalidasi cache Redis dan menyiarkan pembaruan live via SSE/WS dalam `< 2 detik`.
2. **Users, Free VIP Grants & Overrides**:
   - Pencarian user dan filter (`All`, `Paid`, `Free VIP`, `Has Override`).
   - Tombol cepat **"7d Pro Trial"** (`POST /api/billing/reverse-trial`) untuk mengaktifkan **7-Day Reverse Trial** pada user Free.
   - *Slide-over Drawer* untuk memberi VIP Comped (`Lifetime` / `30 Days` / `90 Days` / `365 Days`), slider diskon personal `0–100%`, per-user feature overrides, catatan alasan, serta **Live JSON Preview** hasil resolusi akhir.
3. **Promo Codes & KOL Creator Coupons**:
   - Buat kode kupon standar atau kupon afiliasi KOL (mis. `INDOQUANT25`, `SCALPERPRO20`, `EARLYBIRD50`), atur persentase diskon, batas pemakaian, dan persentase komisi partner.
4. **KOL Affiliates & Reverse Trials**:
   - Memantau jumlah partner aktif, total *attributed revenue* (`$`), kewajiban komisi (`20%–25%`), dan jumlah trader yang sedang menjalani *7-Day Pro Reverse Trial*.
5. **Immutable Entitlement Audit Log**:
   - Mencatat setiap mutasi harga, matrix, grant VIP, reverse trial, settlement checkout, override, dan promo lengkap dengan timestamp UTC, admin actor, target, dan detail perubahan.

---

## 5. Data Feed Add-on Passes, Contextual Paywall & 7-Day Reverse Trial

Selain paket dasar **Pro** (`$12` / `Rp199rb`) dan **Elite** (`$29` / `Rp479rb`), VeloChart menyediakan **À-la-carte Real-Time Pass** dan alur konversi *in-context*:

| Produk / Mekanisme | Kode / Trigger | Harga (IDR / USD) | Manfaat Konversi |
| :--- | :--- | :---: | :--- |
| **IDX BEI Real-Time Pass** | `idx_live_pass` | `Rp79rb` / `\$5` per bln | Membuka stream BEI real-time (`idx_realtime_feed = true`) tanpa wajib upgrade ke Elite |
| **US Equities NASDAQ Real-Time Pass** | `us_live_pass` | `Rp109rb` / `\$7` per bln | Membuka stream NASDAQ/NYSE real-time (`us_realtime_feed = true`) secara modular |
| **Contextual Upgrade Paywall (`UpgradePaywallModal`)** | Dipicu otomatis dari chart/modal yang terkena limit | Promo otomatis (`EARLYBIRD50` / `INDOQUANT25`) | Mengubah momen terbentur limit (indikator, replay 1m, bot webhook, multi-chart, atau badge `DELAYED 15m`) menjadi checkout 1-klik |
| **7-Day Pro Reverse Trial** | `POST /api/billing/reverse-trial` | Gratis 7 Hari (`grantType: "trial"`) | Memungkinkan user Free langsung mencoba fitur Pro penuh sebelum konversi ke langganan berbayar |

---

## 6. Integrasi Payment Gateway & Instant Settlement

Endpoint `POST /api/billing/checkout` otomatis menghitung diskon tertinggi antara **Diskon Personal User** dan **Kode Promo**, sedangkan `POST /api/billing/complete` langsung mengaktifkan plan atau add-on pass, mencatat atribusi omzet kode KOL partner, serta mengirim pembaruan SSE real-time ke terminal:

| Wilayah | Gateway | Metode Pembayaran |
| :--- | :--- | :--- |
| **Indonesia** | **Midtrans / Xendit** | QRIS, Virtual Account (BCA, Mandiri, BRI, BNI), GoPay, OVO, Dana |
| **Global** | **Stripe / Paddle** | Kartu Kredit/Debit, Apple Pay, kalkulasi pajak otomatis |

---

**Sebelumnya:** [04 · Arsitektur Sistem](./04-system-architecture.md) · **Selanjutnya:** [06 · Skema Database & Kontrak API](./06-database-and-api.md) →
