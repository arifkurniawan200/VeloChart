# 09 · Panduan Deploy 100% Gratis (Opsi 1: Tanpa Kartu Kredit)

Panduan ini menjelaskan cara men-deploy **VeloChart** secara **100% gratis tanpa kartu kredit** melalui dua jalur instan:
1. **Live Langsung via GitHub Pages (Otomatis dari repo ini):**
   - **Trading Terminal:** `https://arifkurniawan200.github.io/VeloChart/`
   - **Admin Control Plane:** `https://arifkurniawan200.github.io/VeloChart/admin/`
   - Sinkronisasi Admin ↔ Terminal berjalan real-time `< 50 ms` di browser via `BroadcastChannel` + `localStorage` (**EDGE SYNC**) tanpa server tambahan, sementara live harga Crypto terhubung langsung ke **Binance Public WebSocket**.
2. **Kombinasi Fullstack Cloudflare Pages + Render Free (Singapore)** bila kamu juga ingin menjalankan backend API + SSE server (`services/core-api`).

---

## 1. Arsitektur Deploy Rp 0 (Tanpa Kartu Kredit)

| Komponen | Platform | Output / Runtime | Biaya | Batasan Free Tier |
| :--- | :--- | :--- | :---: | :--- |
| **`apps/web`** (Terminal) | **Cloudflare Pages** | `apps/web/dist` (SPA + Binance WS live) | **Rp 0** | Unlimited static bandwidth, 500 build/bln, **tidak pernah sleep** |
| **`apps/admin`** (Control Plane) | **Cloudflare Pages** | `apps/admin/dist` + Cloudflare Access OTP | **Rp 0** | Dilindungi `X-Robots-Tag: noindex`, cocok digabung Cloudflare Zero Trust |
| **`services/core-api`** (API + SSE) | **Render Free** (`render.yaml`) | Node.js 22 (`pnpm start:api`) region **Singapore** | **Rp 0** | 750 jam/bln; **sleep setelah 15 menit idle** (bangun ~30–60 detik) |
| **PostgreSQL** *(opsional)* | **Neon Free** / **Supabase Free** | Managed Postgres | **Rp 0** | Neon 1 GB permanen (jangan pakai Render Postgres Free karena expire 30 hari) |
| **Redis** *(opsional)* | **Upstash Redis Free** | Serverless Redis | **Rp 0** | Cocok untuk caching entitlement & rate limit awal |
| **CI Otomatis** | **GitHub Actions** | `.github/workflows/ci.yml` | **Rp 0** | Unlimited untuk repo publik (2.000 menit/bln untuk repo privat) |

> **Catatan Stand-alone Resilience:** Jika suatu saat `core-api` di Render sedang tertidur (*cold start* 15 menit idle), Web Terminal & Admin tetap langsung terbuka seketika menggunakan state fallback lokal sambil menunggu stream SSE menyambung ulang otomatis.

---

## 2. Langkah 1 — Deploy `services/core-api` di Render (via Blueprint `render.yaml`)

1. Buat akun di [render.com](https://render.com) menggunakan login **GitHub** (tidak membutuhkan kartu kredit).
2. Klik **New + → Blueprint**.
3. Pilih repository **`arifkurniawan200/VeloChart`** (branch `main`).
4. Render akan otomatis mendeteksi [`render.yaml`](../render.yaml) di root repository dengan konfigurasi siap pakai:
   - **Service Name:** `velochart-core-api`
   - **Region:** `singapore`
   - **Plan:** `free`
   - **Build Command:** `corepack enable && pnpm install --frozen-lockfile && pnpm build:api`
   - **Start Command:** `pnpm start:api`
   - **Health Check:** `/health`
5. Pada form env awal sebelum approve:
   - Biarkan `CORS_ORIGINS` berisi `*` sementara (nanti kita kunci ke URL Cloudflare Pages di Langkah 4).
   - Kosongkan `DATABASE_URL` dan `REDIS_URL` terlebih dahulu jika belum menautkan DB permanen (API tetap berjalan normal memakai store launch preset bawaan).
6. Klik **Deploy Blueprint**, tunggu build selesai, lalu catat URL API kamu (mis. `https://velochart-core-api.onrender.com`).
7. Uji di browser: buka `https://velochart-core-api.onrender.com/health` dan pastikan mengembalikan JSON `"status": "ok"`.

---

## 3. Langkah 2 — Deploy `apps/web` (Trading Terminal) di Cloudflare Pages

1. Buat akun gratis di [dash.cloudflare.com](https://dash.cloudflare.com) (tanpa kartu kredit).
2. Buka menu **Workers & Pages → Create → Pages → Connect to Git**.
3. Pilih repository **`VeloChart`** (`main`), lalu isi konfigurasi build:
   - **Project name:** `velochart-terminal`
   - **Framework preset:** `None` (atau `Vite`)
   - **Build command:**
     ```bash
     corepack enable && pnpm install --frozen-lockfile && pnpm build:web
     ```
   - **Build output directory:** `apps/web/dist`
4. Tambahkan **Environment Variables (Production & Preview)**:
   - `NODE_VERSION` = `22`
   - `VITE_CORE_API_URL` = `https://velochart-core-api.onrender.com` *(tanpa slash di akhir)*
   - `VITE_ADMIN_URL` = `https://velochart-admin.pages.dev` *(sesuaikan dengan nama project Admin di Langkah 3)*
5. Klik **Save and Deploy**. File [`_redirects`](../apps/web/public/_redirects) dan [`_headers`](../apps/web/public/_headers) di `apps/web/public/` otomatis ikut terpaketkan ke `apps/web/dist/`.
6. Catat URL Web Terminal (mis. `https://velochart-terminal.pages.dev`).

> *(Alternatif Vercel)* Kamu juga bisa deploy folder project ke Vercel cukup dengan Root Directory `apps/web` — file [`vercel.json`](../apps/web/vercel.json) SPA rewrite sudah tersedia.

---

## 4. Langkah 3 — Deploy `apps/admin` (Admin Control Plane) di Cloudflare Pages

1. Kembali ke **Workers & Pages → Create → Pages → Connect to Git**, pilih repo yang sama **`VeloChart`**:
   - **Project name:** `velochart-admin`
   - **Build command:**
     ```bash
     corepack enable && pnpm install --frozen-lockfile && pnpm build:admin
     ```
   - **Build output directory:** `apps/admin/dist`
2. Tambahkan **Environment Variables**:
   - `NODE_VERSION` = `22`
   - `VITE_CORE_API_URL` = `https://velochart-core-api.onrender.com`
   - `VITE_WEB_URL` = `https://velochart-terminal.pages.dev`
3. Klik **Save and Deploy**. File [`_headers`](../apps/admin/public/_headers) sudah memasang `X-Frame-Options: DENY` dan `X-Robots-Tag: noindex, nofollow`.
4. **Sangat Disarankan (Gratis — Lindungi Admin Panel):**
   Di Cloudflare Dashboard, aktifkan **Zero Trust → Access → Applications** untuk domain `velochart-admin.pages.dev` dengan kebijakan **Email One-Time PIN** hanya untuk alamat email kamu. Gratis hingga 50 pengguna tanpa kartu kredit!

---

## 5. Langkah 4 — Kunci `CORS_ORIGINS` & Verifikasi Sinkronisasi `< 2 Detik`

1. Masuk kembali ke **Render Dashboard → `velochart-core-api` → Environment**.
2. Ubah variabel **`CORS_ORIGINS`** dari `*` menjadi kedua URL Cloudflare Pages kamu (dipisah koma, tanpa slash di akhir):
   ```text
   https://velochart-terminal.pages.dev,https://velochart-admin.pages.dev
   ```
3. Klik **Save Changes** agar Render me-restart service dengan CORS ketat.
4. **Uji End-to-End Live:**
   - Buka `https://velochart-terminal.pages.dev` dan pastikan status header menampilkan feed live + tidak ada error CORS di DevTools Console.
   - Buka `https://velochart-admin.pages.dev`, verifikasi badge **`API LIVE`** menyala hijau.
   - Coba klik **`Monetization Mode`** lalu **`Publish Matrix to Edge Cache`** → dalam `< 2 detik` di tab Web Terminal (`Dimas / Free Tier`), batasan fitur dan **Upgrade Paywall** otomatis berubah secara live lewat SSE!

---

## 6. Langkah 5 — Kapan Perlu Database Permanen & Upgrade Berbayar?

| Kebutuhan Lanjutan | Solusi Gratis Sebelum Upgrade | Catatan Penting |
| :--- | :--- | :--- |
| **Persistensi DB Permanen** | Daftar **Neon Free** (`1 GB`, tidak expire) lalu jalankan isi [`001_initial_schema.sql`](../infra/db/001_initial_schema.sql) dan [`002_seed_launch_mode.sql`](../infra/db/002_seed_launch_mode.sql) | Hindari Render Postgres Free karena terhapus otomatis setelah 30 hari |
| **Menghilangkan Cold Start 15 Menit** | Upgrade `velochart-core-api` ke Render Starter (`$7/bln`) atau pindah ke Oracle Cloud Always Free (Opsi 2) / VPS Singapore | Wajib jika sudah membuka paket berbayar kepada publik |
| **Gateway WebSocket Rust (`market-gateway`)** | Dockerfile produksi sudah siap di [`services/market-gateway/Dockerfile`](../services/market-gateway/Dockerfile) | Crypto live feed saat ini sudah langsung gratis lewat Binance Public WS di browser |

---

**Sebelumnya:** [08 · Roadmap Eksekusi & Status Implementasi](./08-roadmap-and-status.md) · **Kembali ke:** [Pusat Dokumentasi](./README.md)
