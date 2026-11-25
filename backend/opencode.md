# Backend AC — Dokumentasi Proyek

Backend sistem scan (barcode/SN) produksi AC. REST API Express + PostgreSQL (Prisma) + Redis.

> Dokumentasi API lengkap: lihat [API.md](API.md).

## Tech Stack

- **Node.js** (CommonJS) + **Express 5**
- **Prisma 7** ORM → PostgreSQL (driver adapter `@prisma/adapter-pg`)
- **Redis** (client `redis` v5) — session + caching dashboard
- **bcrypt** password hash
- **cors**, **dotenv**

## Setup

```bash
npm install
cp .env.example .env   # isi sesuai environment
npx prisma generate    # generate client ke src/generated/prisma
node src/index.js      # atau: npx nodemon src/index.js
```

Server wajib bisa konek ke Redis — kalau Redis mati, server tidak start (fatal).

## Environment Variables

Dibaca dari `.env` di root (via `dotenv`):

| Variabel | Dipakai di |
|---|---|
| `PORT` | `src/index.js` |
| `TZ` | process/log timezone (default `Asia/Jakarta`) |
| `DATABASE_URL` | Prisma (`prisma.config.ts`, `lib/prisma.js` via adapter) |
| `REDIS_URL` | `src/config/redis.js` (ada fallback hardcoded di kode) |
| `SESSION_TTL` | durasi session (detik, default 8 jam) di `login.js` & `auth.js` |

## Struktur

```
index.js                       # kosong (entry point = src/index.js)
lib/prisma.js                  # PrismaClient singleton (global reuse)
middlewares/
  auth.js                      # verifikasi JWT Bearer token
  logger.js                    # log request [time] method url ip
prisma/schema.prisma           # skema DB (8 model)
prisma.config.ts               # konfigurasi Prisma CLI
src/
  index.js                     # setup Express: cors, json, routing
  config/redis.js              # client Redis + reconnect strategy
  routes/
    login.js  rdps.js  rgscan.js  users.js
    model.js  line.js  pin.js  bomlist.js
    uph.js                     # KOSONG — belum ada endpoint
```

## CORS

Origin diallowlist manual di `src/index.js`. Request tanpa header `Origin` (Postman/curl) selalu diizinkan. Header custom yang diizinkan: `Authorization`, `Content-Type`, `idregist`, `iduser`, `X-Requested-With`, `Accept`. Body limit 5mb.

## Auth — Session (Redis + Cookie)

Flow: `POST /auth/login` → validasi user di PostgreSQL → buat `session_id` (random 32-byte hex) → simpan user payload di Redis `session:<id>` (TTL `SESSION_TTL`) → `Set-Cookie: session_id=...` (HttpOnly, SameSite=Lax, Secure hanya di production).

- Semua route kecuali `/auth/*` diproteksi middleware `auth` (`middlewares/auth.js`) yang membaca cookie `session_id`, cek ke Redis, lalu isi `req.user`.
- Gagal login (user/password salah) → counter `login_fail:<ip>` di Redis; setelah 5x → 429 lockout 10 menit.
- `POST /auth/logout` → hapus session dari Redis + bersihkan cookie.
- Tanpa JWT sama sekali (jsonwebtoken sudah di-uninstall).

## API Endpoints

Semua route (kecuali `/auth/*`) butuh cookie `session_id` dari login.

### /auth (tanpa auth)
| Method | Path | Fungsi |
|---|---|---|
| POST | `/auth/login` | login username+password → buat session Redis + Set-Cookie |
| POST | `/auth/logout` | hapus session + hapus cookie |

### /rdps (Record Scan)
| Method | Path | Fungsi |
|---|---|---|
| GET | `/rdps/scan` | validasi regist + total/last scan + bomlist (header `idregist`) |
| GET | `/rdps/dashboard` | agregasi UPH per jam/shift, cache Redis 60s (query `keyword`) |
| GET | `/rdps/history` | riwayat scan per regist (query `page`, `limit`, `keyword`; header `idregist`) |
| POST | `/rdps/post` | simpan scan baru — validasi double scan, missed scan, akurasi, dalam transaksi |
| PUT | `/rdps/edit/:id` | edit record scan |
| DELETE | `/rdps/delete/:id` | hapus record scan |
| GET | `/rdps/total-po-scan` | ringkasan count per model/PO/order/subline |
| GET | `/rdps/export-scan-history` | export riwayat scan by model/order/PO/subline |
| GET | `/rdps/export-odf-po-detail` | export detail regist by model/order/PO/subline |

### /registscan (Registrasi Batch)
| Method | Path | Fungsi |
|---|---|---|
| GET | `/registscan` | daftar registrasi (superuser: semua; lain: by user) |
| GET | `/registscan/checkregist` | regist yg plan belum terpenuhi (header `iduser`) |
| POST | `/registscan/post` | buat registrasi baru (validasi ada di bomlist) |
| PUT | `/registscan/edit/:id` | edit registrasi |
| DELETE | `/registscan/delete/:id` | hapus registrasi |

### /users
| Method | Path | Fungsi |
|---|---|---|
| GET | `/users` | list user + pagination + keyword |
| POST | `/users/regist` | daftar user baru (bcrypt hash) |
| PUT | `/users/update/:id` | update user (password opsional) |
| DELETE | `/users/delete/:id` | hapus user |

### /model
| Method | Path | Fungsi |
|---|---|---|
| GET | `/model` | list model |
| POST | `/model/post` | tambah model (cegah duplikat) |
| PUT | `/model/edit/:id` | edit model |
| DELETE | `/model/delete/:id` | hapus model |

### /line
| Method | Path | Fungsi |
|---|---|---|
| GET | `/line` | list line |
| POST | `/line/post` | tambah line (uppercase, cegah duplikat) |
| DELETE | `/line/:id` | hapus line |

### /pin
| Method | Path | Fungsi |
|---|---|---|
| GET | `/pin` | list pin per tanggal |
| POST | `/pin/post` | set pin untuk tanggal tertentu |
| POST | `/pin/compare` | validasi pin terhadap pin hari ini |
| DELETE | `/pin/delete/:id` | hapus pin |

### /bomlist
| Method | Path | Fungsi |
|---|---|---|
| GET | `/bomlist` | list bomlist + pagination |
| POST | `/bomlist/post` | tambah bomlist |
| PUT | `/bomlist/edit/:id` | edit bomlist |
| DELETE | `/bomlist/delete/:id` | hapus bomlist |

## Database (prisma/schema.prisma)

8 model: `bomlist`, `recordscan`, `registscan`, `line`, `model`, `uph`, `users`, `pin`. UUID PK via `gen_random_uuid()`. `recordscan` punya banyak index (trgm + biasa). Relasi: `uph` ↔ `line` & `model`. Generator output ke `src/generated/prisma`.

## Catatan Penting

- `src/routes/uph.js` dan `index.js` (root) masih **kosong**.
- Dashboard pakai `$queryRawUnsafe` dengan interpolasi string `keyword` langsung ke SQL — **risiko SQL injection**, jangan di-expose ke publik tanpa sanitasi.
- Fallback Redis password hardcoded di `src/config/redis.js` (ganti kalau produksi).
- Tidak ada script test (`npm test` hanya placeholder), tidak ada linter/typecheck.
- Prisma 7: `url` koneksi tidak ada di `prisma/schema.prisma`; untuk `prisma db push`/migrate URL diambil dari `datasource.url` di `prisma.config.ts`, runtime pakai adapter di `lib/prisma.js`.
- Perlu migrasi/extend schema: `npx prisma migrate dev --name <nama>` (path migrasi di `prisma/migrations`, dikonfigurasi di `prisma.config.ts`).
