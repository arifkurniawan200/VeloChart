# Pusat Dokumentasi VeloChart

Selamat datang di dokumentasi teknis & produk lengkap untuk **VeloChart** — terminal charting multi-aset berkecepatan tinggi (60–120 FPS) untuk Web (PWA) dan Desktop (Tauri v2), dilengkapi sistem monetisasi dinamis berbasis *feature-gating* dan *Admin Control Plane*.

---

## Peta Dokumentasi Berdasarkan Peran

| Dokumen | Fokus Pembahasan | Target Pembaca |
| :--- | :--- | :--- |
| [01 · Gambaran Produk & Pasar](./01-product-overview.md) | Visi, perbandingan dengan TradingView, strategi data multi-aset (Crypto, FX, IDX, US), dan KPI non-fungsional | Product Owner, Trader, Stakeholder |
| [02 · Panduan Fitur Lengkap](./02-features.md) | Engine chart (7 tipe), daftar lengkap 27 indikator, VeloScript IDE & Backtester, 12 drawing tools, Bar Replay + Paper Trading, Alert & Webhook, Order Book, dan Desktop Superpowers | Trader, QA, Frontend Engineer |
| [03 · Tech Stack & Keputusan Teknis](./03-tech-stack.md) | Daftar seluruh library/runtime, alasan pemilihan setiap stack, tabel perbandingan Tauri v2 vs Electron vs Native, serta atribusi lisensi | Tech Lead, Architect |
| [04 · Arsitektur Sistem End-to-End](./04-system-architecture.md) | Diagram arsitektur, pipeline Zero-React-Re-render, Web Worker/WASM compute, fan-out 1-to-N Market Gateway, dan alur real-time Entitlement sync (`< 2s`) | Backend, Frontend, Systems Engineer |
| [05 · Monetisasi & Dynamic Feature-Gating](./05-monetization-and-entitlements.md) | Resolusi prioritas 4 lapis, matriks lengkap 13 feature key (Launch Mode vs Free/Pro/Elite), VIP gratis, override per-user, Midtrans/Xendit/Stripe, dan Audit Log | Business Owner, Admin, Billing Dev |
| [06 · Skema Database & Kontrak API](./06-database-and-api.md) | Diagram ER 10 tabel PostgreSQL + TimescaleDB hypertable, kunci Redis, endpoint REST Core API, protokol WebSocket Gateway (JSON/MessagePack), dan payload Webhook | Backend, Fullstack, Integrator |
| [07 · Struktur Monorepo & Panduan Development](./07-monorepo-and-development.md) | Struktur folder lengkap, variabel lingkungan `.env`, cara menjalankan Web/Admin/API/Rust/Docker/Desktop, testing, dan panduan menambah indikator/flag baru | Developer, DevOps |
| [08 · Roadmap Eksekusi & Status Implementasi](./08-roadmap-and-status.md) | Roadmap Phase 1–4 beserta status aktual seluruh modul di repository ini | Semua Tim |
| [09 · Panduan Deploy 100% Gratis (Opsi 1)](./09-free-deployment-guide.md) | Deploy Rp 0 tanpa kartu kredit ke **Cloudflare Pages** (`web`/`admin`) + **Render Free** (`render.yaml`) + GitHub Actions CI | Founder, DevOps |

---

## Arsip Referensi Blueprint Asli

Dokumen perencanaan awal dan prototipe HTML interaktif yang menjadi fondasi eksekusi repository ini tersimpan rapi di:
- [PRD Asli (`docs/reference/PRD.md`)](./reference/PRD.md)
- [Arsitektur Awal (`docs/reference/TECH-STACK-ARCHITECTURE.md`)](./reference/TECH-STACK-ARCHITECTURE.md)
- [Prototipe Terminal HTML (`docs/reference/prototypes/trading-terminal.html`)](./reference/prototypes/trading-terminal.html)
- [Prototipe Admin Control Plane HTML (`docs/reference/prototypes/admin-monetization-dashboard.html`)](./reference/prototypes/admin-monetization-dashboard.html)
