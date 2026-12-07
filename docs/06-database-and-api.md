# 06 · Skema Database, Redis & Kontrak API

Dokumen ini mendokumentasikan struktur tabel PostgreSQL + TimescaleDB ([`001_initial_schema.sql`](../infra/db/001_initial_schema.sql)), pola kunci Redis, kontrak REST/SSE dari `services/core-api`, serta protokol WebSocket dari `services/market-gateway`.

---

## 1. Diagram Entity-Relationship (PostgreSQL 16 + TimescaleDB)

```mermaid
erDiagram
    plans ||--o{ plan_features : "has"
    features ||--o{ plan_features : "configured in"
    users ||--o{ subscriptions : "holds"
    plans ||--o{ subscriptions : "defines"
    users ||--o{ user_entitlement_overrides : "has"
    features ||--o{ user_entitlement_overrides : "overridden"
    users ||--o{ user_discounts : "receives"
    users ||--o{ admin_audit_logs : "acted by"
    users ||--o{ workspaces : "owns"
    users ||--o{ alerts : "creates"
    plans ||--o{ promo_codes : "targets"

    plans {
      text id PK
      text name
      numeric price_usd
      int price_idr
    }
    features {
      text feature_key PK
      text label
      text value_type
    }
    plan_features {
      text plan_id PK,FK
      text feature_key PK,FK
      jsonb value_json
    }
    users {
      uuid id PK
      text email UK
      text display_name
      text role
    }
    subscriptions {
      uuid id PK
      uuid user_id FK
      text plan_id FK
      text grant_type
      text status
      timestamptz expires_at
    }
    user_entitlement_overrides {
      uuid id PK
      uuid user_id FK
      text feature_key FK
      jsonb value_json
      text reason
      timestamptz expires_at
    }
    promo_codes {
      text code PK
      text discount_type
      numeric discount_value
      int max_redemptions
      int redeemed_count
      text affiliate_name
      text affiliate_email
      numeric commission_pct
      numeric attributed_revenue_usd
      boolean is_active
    }
    user_discounts {
      uuid id PK
      uuid user_id FK
      text discount_type
      numeric discount_value
      boolean is_active
    }
    admin_audit_logs {
      bigserial id PK
      uuid admin_id FK
      text action
      text target_type
      text target_id
      jsonb before_json
      jsonb after_json
    }
    workspaces {
      uuid id PK
      uuid user_id FK
      text name
      jsonb layout_json
    }
    alerts {
      uuid id PK
      uuid user_id FK
      text symbol
      text timeframe
      jsonb condition
      jsonb channels
      boolean is_active
    }
```

### TimescaleDB Hypertable & Continuous Aggregates
- Tabel `ohlcv_candles` dikonversi menjadi *hypertable* dengan partisi waktu pada kolom `time` dan primary key `(symbol, time)`.
- Materialized view agregasi berkelanjutan (*continuous aggregates*) otomatis tersedia untuk bucket **`ohlcv_candles_5m`**, **`ohlcv_candles_15m`**, **`ohlcv_candles_1h`**, dan **`ohlcv_candles_1d`**.

---

## 2. Konvensi Kunci & Channel Redis

| Pola Kunci / Channel | Kegunaan | TTL / Mekanisme |
| :--- | :--- | :--- |
| `entitlements:{userId}` | Cache JSON hasil resolusi entitlement user | TTL 300s + invalidasi paksa saat admin edit |
| `entitlements:matrix` | Cache global matrix 3 paket × 13 fitur | Invalidasi saat **"Publish Matrix"** |
| `channel:entitlements.updated` | Redis Pub/Sub memberi tahu Core API agar push SSE/WS ke klien | Real-time (`< 2s`) |
| `channel:ticks.{SYMBOL}` | Aliran tick harga dari Market Gateway ke Alert Worker | Fire-and-forget Pub/Sub (`< 50ms`) |

---

## 3. Referensi Endpoint Core API (`services/core-api`, Port `4000`)

### 3.1 Health & Client Entitlements
| Method | Path | Deskripsi |
| :--- | :--- | :--- |
| `GET` | `/health` | Status service, `presetMode` aktif, dan `cacheVersion` |
| `GET` | `/api/entitlements/:userId` | Mengembalikan hasil resolusi hak akses lengkap + `provenance` |
| `GET` | `/api/entitlements/stream` | Stream **Server-Sent Events (SSE)** untuk sinkronisasi hak akses `< 2 detik` |

```bash
curl -s http://localhost:4000/api/entitlements/u2 | jq .
```

### 3.2 Admin Control Plane
| Method | Path | Body / Deskripsi |
| :--- | :--- | :--- |
| `GET` | `/api/admin/overview` | Metrik MRR, jumlah paid subscriber, comped VIP, dan override aktif |
| `GET` | `/api/admin/matrix` | Daftar paket, 13 feature definitions, dan matriks aktif |
| `PUT` | `/api/admin/matrix/:planId/:featureKey` | Ubah satu sel matriks: `{ "value": 25 }` atau `{ "value": true }` |
| `POST` | `/api/admin/matrix/preset` | Terapkan preset global: `{ "preset": "launch" \| "monetization" }` |
| `POST` | `/api/admin/matrix/publish` | Invalidate cache, naikkan `cacheVersion`, catat audit log, broadcast SSE |
| `GET` | `/api/admin/users` | Daftar seluruh user beserta hasil resolusi entitlement-nya |
| `PUT` | `/api/admin/users/:userId/access` | Atur Comped VIP, diskon personal `%`, dan per-user overrides |
| `GET` | `/api/admin/promos` | Daftar seluruh kode promo standar & promo KOL affiliate |
| `POST` | `/api/admin/promos` | Buat kupon baru (opsional `affiliateName`, `affiliateEmail`, `commissionPct`) |
| `PATCH` | `/api/admin/promos/:code` | Toggle status aktif/nonaktif kode promo |
| `GET` | `/api/admin/affiliates` | Ringkasan partner KOL, redemptions, attributed revenue, & komisi terutang |
| `GET` | `/api/admin/audit-logs` | Riwayat immutable audit log |

### 3.3 Workspaces, Alerts, Test Webhook, Billing & Reverse Trial
| Method | Path | Deskripsi |
| :--- | :--- | :--- |
| `GET` / `POST` | `/api/workspaces` | Ambil atau simpan konfigurasi layout multi-chart |
| `GET` / `POST` | `/api/alerts` | Daftar atau buat rule alert baru (`DELETE /api/alerts/:id` untuk hapus) |
| `POST` | `/api/alerts/test-webhook` | Render & kirim uji payload bot (`standard_json`, `3commas`, `cornix`, `telegram_vip`, `discord`) lengkap TP/SL |
| `POST` | `/api/billing/checkout` | Hitung nominal akhir (plan atau add-on `idx_live_pass` / `us_live_pass`) setelah diskon / promo |
| `POST` | `/api/billing/complete` | Selesaikan settlement QRIS/Xendit/Stripe, aktifkan plan/add-on, catat komisi KOL, & push SSE |
| `POST` | `/api/billing/reverse-trial` | Aktifkan **7-Day Pro Reverse Trial** (`grantType: "trial"`) untuk user Free |

```bash
curl -s -X POST http://localhost:4000/api/billing/checkout \
  -H "Content-Type: application/json" \
  -d '{"userId":"u3","planId":"pro","provider":"midtrans","currency":"IDR","promoCode":"EARLYBIRD50"}'
```

Contoh respons checkout:
```json
{
  "checkoutId": "chk_1765065000000",
  "provider": "midtrans",
  "planId": "pro",
  "currency": "IDR",
  "baseAmount": 199000,
  "discountPct": 50,
  "appliedPromo": "EARLYBIRD50",
  "discountAmount": 99500,
  "finalAmount": 99500,
  "paymentMethods": ["qris", "va_bca", "va_mandiri", "gopay", "ovo", "dana"]
}
```

---

## 4. Protokol Market Gateway (`services/market-gateway`, Port `4100`)

| Endpoint | Deskripsi |
| :--- | :--- |
| `GET /health` | Status service dan jumlah subscriber WebSocket aktif |
| `GET /api/symbols` | Daftar simbol normalisasi beserta sumber feed dan desimal |
| `GET /api/candles/{symbol}?tf=15m&limit=120` | Mengembalikan array `NormalizedCandle` historis (sintaks Axum 0.8 `{symbol}`) |
| `GET /ws?encoding=json\|msgpack` | Stream WebSocket *tick* real-time dalam JSON teks atau biner MessagePack |

Perintah WebSocket dari klien:
```json
{ "op": "subscribe", "symbols": ["BTCUSDT", "BBCA.JK"] }
```

---

## 5. Template Payload Webhook Alert (`services/alert-worker` & Core API)

Modul [`dispatcher.rs`](../services/alert-worker/src/dispatcher.rs) menyediakan enum **`BotTemplate`** serta [`POST /api/alerts/test-webhook`](#33-workspaces-alerts-test-webhook-billing--reverse-trial):

1. **Custom JSON Webhook (`StandardJson`)**:
```json
{
  "event": "alert.triggered",
  "alert_id": "al-1",
  "user_id": "u1",
  "symbol": "BTCUSDT",
  "price": 98650.0,
  "message": "BTCUSDT crossed UP 98500",
  "triggered_at_ms": 2000
}
```
2. **3Commas DCA Bot (`ThreeCommas` / `3commas`)**: `{ "action": "start_deal", "pair": "<SYMBOL>", "signal_price": ..., "take_profit_pct": ..., "stop_loss_pct": ... }`.
3. **Cornix Auto-Trade (`CornixSignal` / `cornix`)**: `{ "signal_type": "LONG", "symbol": "<SYMBOL>", "entry_zone": [...], "take_profits": [...], "stop_loss": ... }`.
4. **Telegram VIP Channel (`TelegramVipChannel` / `telegram_vip`)**: Markdown siap kirim ke grup sinyal VIP lengkap harga Entry / TP / SL.
5. **Discord Webhook (`discord`)**: Mengirim `embeds` dengan judul `VeloChart Alert · <SYMBOL>`, deskripsi pemicu, dan field Price + TP/SL.

---

**Sebelumnya:** [05 · Monetisasi & Dynamic Feature-Gating](./05-monetization-and-entitlements.md) · **Selanjutnya:** [07 · Struktur Monorepo & Panduan Development](./07-monorepo-and-development.md) →
