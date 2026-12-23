# Deploy — Backend AC (fresh server)

Panduan setup baru: satu server, PostgreSQL + Redis self-hosted, dijalankan pakai pm2, skema lewat Prisma migration.

## Prasyarat

- Node.js `^20.19 || ^22.12 || >=24` (syarat Prisma 7)
- PostgreSQL 13+ (`gen_random_uuid()` sudah built-in)
- Redis
- TLS (wajib kalau `NODE_ENV=production` — lihat bagian [TLS](#tls))

## 1. Provision PostgreSQL & Redis

```bash
sudo apt update && sudo apt install -y postgresql redis-server

# Role aplikasi harus jadi OWNER database: pg_trgm trusted extension di PG13+,
# jadi owner bisa CREATE EXTENSION tanpa superuser.
sudo -u postgres psql -c "CREATE ROLE ac_app LOGIN PASSWORD 'STRONG_PASSWORD';"
sudo -u postgres psql -c "CREATE DATABASE backend_ac OWNER ac_app;"

sudo systemctl enable --now postgresql redis-server
redis-cli ping   # harus PONG (default: bind 127.0.0.1, tanpa password)
```

`pgcrypto` tidak perlu. `pg_trgm` dibuat otomatis oleh migration (lihat langkah 2).

## 2. Deploy aplikasi

```bash
cd /srv/backend-ac
npm ci
npx prisma generate          # wajib: src/generated/prisma ada di .gitignore
npx prisma migrate deploy    # bikin schema + pg_trgm + semua index
npx prisma migrate status    # pastikan bersih
npm run seed                 # isi master `line` (16 stasiun) — idempotent
```

Pakai `migrate deploy` (bukan `migrate dev` / `db push`) — tidak pernah reset atau minta konfirmasi.
Baris `CREATE EXTENSION IF NOT EXISTS pg_trgm;` ada di awal `prisma/migrations/20260912000000_init/migration.sql`
supaya deploy di database kosong langsung jalan tanpa langkah manual.

## 3. Environment Variables

Buat `.env` di root project:

```
NODE_ENV=production
TZ=Asia/Jakarta
PORT=3001
DATABASE_URL=postgresql://ac_app:STRONG_PASSWORD@127.0.0.1:5432/backend_ac
REDIS_URL=redis://127.0.0.1:6379
SESSION_TTL=28800
# false untuk LAN HTTP; true untuk deployment HTTPS.
COOKIE_SECURE=false
CORS_ORIGINS=https://scan.example.com
PACKING_OUTPUT_PATTERNS=PACKING OUTPUT
```

- `CORS_ORIGINS` = origin frontend persis (skema + host + port), dipisah koma. Kosong = semua request browser cross-origin ditolak. Beda port dihitung origin berbeda, dan nilai dengan trailing slash tidak cocok. Sisi frontend (build, `.env`, pm2) ada di `FE-scanning-AC/docs/deployment.md`.
- `SESSION_TTL` dalam detik (default 8 jam).
- `COOKIE_SECURE=false` untuk LAN tanpa HTTPS. Jika variabel tidak diisi, production default ke `Secure`.
- `PACKING_OUTPUT_PATTERNS` menentukan line mana yang dianggap stasiun terakhir, tempat pengecekan "unit terlewat scan" dijalankan. Isinya pola nama dipisah koma, mis. `PACKING IDU OUT,PACKING ODU OUT`.

  **Setel ini sesuai nama line di master, dan pastikan polanya tidak ikut cocok dengan line packing input** — kalau ikut cocok, unit akan ditolak saat baru masuk packing karena stasiun setelahnya belum discan. Kalau tidak ada line yang cocok, validasi terlewat-scan tidak pernah berjalan (tanpa error apa pun). Cek dengan mengenali nama line di `SELECT line FROM line`.

## 4. Bootstrap user pertama

Seed dapat membuat satu user `superuser` tanpa password hardcoded. Berikan credential hanya untuk satu proses seed,
lalu jangan simpan passwordnya di `.env` atau shell history:

```bash
read -rp "Username admin: " SEED_ADMIN_USERNAME
read -srp "Password admin: " SEED_ADMIN_PASSWORD; echo
export SEED_ADMIN_USERNAME SEED_ADMIN_PASSWORD
npm run seed
unset SEED_ADMIN_USERNAME SEED_ADMIN_PASSWORD
```

Opsional: `SEED_ADMIN_EMAIL`, `SEED_ADMIN_DEPARTEMENT` (default `IT`), dan `SEED_ADMIN_SECTION` (default `IT`).
Seed idempotent: username yang sudah ada akan dilewati. `superuser` melihat semua registrasi; role lain hanya miliknya sendiri.

## 5. Jalankan dengan pm2

```bash
sudo npm i -g pm2
pm2 start ecosystem.config.cjs --env production
pm2 save
pm2 startup     # jalankan perintah yang dicetak
```

Catatan:

- Konfigurasi PM2 ada di `ecosystem.config.cjs`; jalankan dari root project supaya `cwd` dan `.env` terbaca benar.
- Server **fatal kalau Redis mati** saat boot. Nyalakan Redis dulu.
- Jalankan perintah `prisma` CLI dari root project (`prisma.config.ts` baca `.env` relatif ke cwd).
- Cek kesiapan: `curl -s localhost:3001/health` (proses hidup) dan `curl -s localhost:3001/ready` (Postgres + Redis bisa dipakai). `/ready` balas 503 kalau ada dependency yang mati — itulah yang dipakai load balancer untuk berhenti mengirim request, sedangkan `/health` tetap 200 supaya pm2 tidak me-restart proses tanpa henti.
- Restart lewat `pm2 reload`/`pm2 restart` aman: proses menangkap `SIGTERM`, berhenti menerima request baru, lalu menutup Prisma dan Redis sebelum keluar (maksimal 10 detik).

## 6. TLS

Dengan `COOKIE_SECURE=true`, cookie session diberi flag `Secure`. Untuk LAN tanpa HTTPS, set
`COOKIE_SECURE=false`; kalau tidak, browser membuang cookie tanpa error dan semua request setelah login menjadi 401.
Untuk deployment HTTPS, set `COOKIE_SECURE=true` dan terminasi TLS di depan aplikasi (nginx/Caddy).

## 7. Seed master data

Urutannya penting, tiap langkah jadi syarat langkah berikutnya:

1. `line` — `npm run seed` (atau `npx prisma db seed`) mengisi 17 baris:
   - 10 stasiun AC yang dulu hardcoded di `src/routes/rdps.js` —
     `LINE {IDU,ODU} {ASSY,TESTING,PACKING} {INPUT,OUTPUT}` tanpa packing output
   - 2 stasiun terakhir AC — `LINE IDU PACKING OUTPUT`, `LINE ODU PACKING OUTPUT`
   - `LINE ODU REFRIGERANT` — uses the same optional barcode sample fields as other lines. Fill only SN for SN-only scanning.
   - 4 line Washing Machine — `LINE WM {ASSY INPUT,ASSY PCB,PACKING INPUT,PACKING OUTPUT}`
     (WM tanpa pembagian IDU/ODU, sama seperti kategori `WASHING MACHINE` yang `unit_type`-nya kosong)

   Idempotent (line yang sudah ada dilewati), jadi aman dijalankan ulang setiap deploy. Line lain ditambah
   lewat `POST /line/post` (disimpan uppercase + di-trim).

   Dua baris packing output itu wajib ada: validasi "unit terlewat scan" hanya berjalan di stasiun yang
   namanya cocok dengan `PACKING_OUTPUT_PATTERNS` (default `PACKING OUTPUT`). Kalau nama line packing output
   di pabrik berbeda, samakan `STATION_LINES` di `prisma/seed.js` **dan** `PACKING_OUTPUT_PATTERNS` di `.env`;
   seed akan mencetak peringatan kalau tidak ada satu pun line yang cocok (tanda validasi itu mati).
2. `model` — `POST /model/post` (butuh `product` + `unit_type` sesuai kategori)
3. `bomlist` — `POST /bomlist/post` (wajib ada sebelum registrasi batch)
4. `uph` — login sebagai `superuser`, lalu buka halaman `/uph`. Pilih model, line, isi target UPH, dan klik **Save**. Menyimpan kombinasi model + line yang sama memperbarui target yang ada.

Hal penting saat seed:

- **`product` = kategori** dan wajib diisi di `POST /model/post`: `AC` atau `WASHING MACHINE` (dinormalisasi
  uppercase). Kategori menentukan `unit_type` yang boleh dipakai:

  | Kategori | `unit_type` |
  |---|---|
   | `AC` | `IDU` / `ODU` / `CASSETTE` / `PORTABLE` |

   Setelah mengubah daftar di `lib/input.js`, restart backend lalu refresh halaman frontend:
   kategori di-cache di memori browser selama sesi. `PORTABLE` memakai alur master model,
   registrasi, scan, dan UPH yang sama dengan tipe AC lain; tidak perlu migrasi database
   karena kolom `unit_type` sudah `varchar(10)`.
  | `WASHING MACHINE` | kosong (`NULL`) |

- **`bomlist.model` = model dasar**, tanpa `(IDU)`/`(ODU)`. BOM dicocokkan persis dengan `registscan.model` +
  `order_number`, dan dipakai bersama semua tipe unit.
- **`model` diisi satu baris per tipe unit.** Model dasar yang sama boleh punya beberapa baris, misal
  `AN05CDG` + `IDU` dan `AN05CDG` + `ODU`, semuanya berkategori `AC`.
- **Model wajib terdaftar di master model sebelum registrasi batch.** `POST /registscan/post` menolak (`400`)
  kombinasi `model` + `unit_type` yang tidak ada di `/model`. Lengkapi master model dulu.
- **`uph` per tipe unit.** `uph` menunjuk ke baris `model` tertentu, jadi target IDU, ODU, CASSETTE, dan PORTABLE diatur
  terpisah (otomatis, tidak perlu kolom tambahan).
- **Dashboard join `model.model` + `model.unit_type`** (nilai `NULL` juga dicocokkan). Kalau baris master belum
  ada, model itu tidak muncul di dashboard (INNER JOIN). Tanpa baris `uph`, field `suph` bernilai `null`.

Menambah kategori baru (mis. `REFRIGERATOR`) cukup menambah entri di `CATEGORIES` pada `lib/input.js` beserta
daftar `unit_type`-nya — tidak perlu migration selama kolom `product` dan `unit_type` sudah ada.

## 8. Catatan operasional

- **Restart Redis = semua user logout.** Session hanya di Redis. Aktifkan AOF kalau restart tak terduga sering terjadi.
- `/health` sengaja tidak menyentuh Postgres/Redis supaya pm2 tidak me-restart proses terus-menerus saat dependency
  mati. Untuk memantau dependency pakai `/ready` (balas 503), bukan `/health`.
- Field SN disimpan uppercase.
