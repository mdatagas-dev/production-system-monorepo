# UPDATE-WM.md — Dukungan kategori **WASHING MACHINE**

Catatan perubahan untuk menambah kategori produk **Washing Machine** di samping **AC**.
Dokumen ini ringkasan; kontrak API lengkap ada di `API.md`, langkah deploy di `docs/deployment.md`.

Status: sudah jalan dan terverifikasi di lokal (backend + frontend). Perubahan **belum di-commit**.

---

## 1. Konsep: kategori menentukan `unit_type`

Kategori disimpan di kolom `model.product` (nama kolom lama, isinya sekarang kategori).
Satu-satunya sumber kebenaran daftar kategori ada di **`lib/input.js`**:

```js
const CATEGORIES = {
  AC: ["IDU", "ODU", "CASSETTE", "PORTABLE"],   // cassette dan portable masuk grup AC
  "WASHING MACHINE": [],            // tanpa pembagian unit
};
```

Aturannya:

| Kategori | `unit_type` sah |
|---|---|
| `AC` | `IDU`, `ODU`, `CASSETTE`, `PORTABLE` |
| `WASHING MACHINE` | **kosong** — disimpan `NULL`, bukan string `""` |

Konsekuensi penting untuk WM:

- `model`, `registscan`, dan `bomlist` **tetap satu baris per model dasar**. Model AC ditulis tanpa akhiran
  `(IDU)`/`(ODU)` (tipe unit pindah ke kolomnya sendiri), dan model WM ditulis apa adanya: `WD105N1`.
- Tampilan gabungan tetap `AN05CDG (IDU)` untuk AC, tapi WM tampil polos `WD105N1` — lihat `displayModel()`
  di `src/lib/categories.js` (FE) dan `src/routes/rdps.js` (backend).
- WM boleh punya rangkaian line sendiri, tidak harus mengikuti rangkaian AC (lihat bagian 5).

---

## 2. Yang berubah

### Backend (`backend-ac`)

| File | Perubahan |
|---|---|
| `lib/input.js` | `CATEGORIES` + `resolveUnitType()` — validasi `unit_type` terhadap kategorinya. Kategori berdaftar kosong → `unit_type` wajib kosong dan disimpan `NULL` |
| `prisma/schema.prisma` | `registscan.unit_type` (`VarChar(10)`, nullable); `model.unit_type` nullable; `sn_box` → **`pcb_odu`**; tambah **`pcb_wm`** + **`frame_pcb`** di BOM, registrasi, dan hasil scan |
| `src/routes/meta.js` (baru) | `GET /meta/categories` — mengekspos `CATEGORIES` supaya frontend tidak menyimpan daftarnya sendiri |
| `src/routes/model.js` | `POST /model/post` + `PUT /model/edit/:id` memakai `resolveUnitType()`; filter `?product=`; keyword UUID ikut dicocokkan ke `id`; `orderBy model asc`; duplikat → **400** (dulu 500) |
| `src/routes/rdps.js` | Semua query dashboard/ODF menyaring `unit_type`, ditampilkan sebagai `model (unit_type)`; `checkMissedScan` mengambil daftar stasiun dari batch itu sendiri; kolom `pcb_odu`, **`pcb_wm`**, dan **`frame_pcb`** disimpan di `recordscan` seperti komponen lain |
| `src/routes/line.js` | `POST /line/post` menolak input non-string / kosong / >255 char dengan **400** (dulu TypeError → 500), dan menyimpan nama line dalam bentuk ter-trim + uppercase |
| `src/routes/rgscan.js` | `unit_type` ikut di-select/`GROUP BY` dan divalidasi ke master model (`null` untuk WM); baris WM disimpan dengan `unit_type: null` |
| `prisma/seed.js` (baru) | Seed master `line`: 12 stasiun AC + **4 line WM** |
| `.env.example`, `API.md`, `docs/deployment.md` | `PACKING_OUTPUT_PATTERNS`, endpoint probe, langkah seed |

### Frontend (`FE-scanning-AC`)

| File | Perubahan |
|---|---|
| `src/lib/categories.js` | Kategori diambil dari `GET /meta/categories` (di-cache per sesi) lewat hook `useCategories()`. Menambah kategori baru **cukup di backend** |
| `src/components/form/formModel.jsx` | Pilihan Unit Type mengikuti kategori terpilih; kategori tanpa pembagian unit tidak menampilkan pilihan itu sama sekali (`unitOptions.length > 0`), jadi WM tidak bisa tersimpan dengan `unit_type` berisi |
| `src/components/form/formRegisScan.jsx` | Unit Type diambil dari master model + kategori (irisan). Model WM → `unit_type` dikosongkan sehingga tidak ikut terkirim; BATCH berupa saran dari `bomlist.order_number`, dibatasi ke model terpilih |
| `src/app/upload/production/page.jsx` | Kolom template divalidasi saat file dibuka: `sn_box` dipetakan ke `pcb_odu`; **`pcb_wm`** dan **`frame_pcb`** didukung; semua file scan perlu `sn` |
| `src/components/state/errorState.jsx` (baru) | Dipakai 19 halaman: gagal fetch menampilkan pesan + "Coba lagi", bukan spinner tanpa akhir |

`GET /meta/categories` mengembalikan bentuk:

```json
{ "data": { "AC": ["IDU", "ODU", "CASSETTE", "PORTABLE"], "WASHING MACHINE": [] } }
```

---

## 3. Cara menerapkan

```bash
cd backend-ac

npx prisma generate
npx prisma migrate deploy     # unit_type, pcb_wm/frame_pcb, dan migrasi data binding lama
npm run seed                  # master `line`: 12 AC + 4 WM (idempotent)
```

`npm run seed` mencetak status validasi tiap kali dijalankan:

```
Seed line selesai: 16 dibuat, 0 sudah ada.
Validasi "unit terlewat scan" aktif di stasiun: LINE IDU PACKING OUTPUT, LINE ODU PACKING OUTPUT, LINE WM PACKING OUTPUT
```

Kalau tercetak `PERINGATAN: … TIDAK akan berjalan`, nama line packing output tidak cocok dengan
`PACKING_OUTPUT_PATTERNS` — perbaiki sebelum dipakai produksi (lihat bagian 6).

---

## 4. Urutan input master WM

1. **Model** — `/modeltv/create`: Brand `HISENSE`, Model `WD105N1`, kategori `WASHING MACHINE`,
   Unit Type dibiarkan kosong.
2. **BOM** — `/bomlist/create`: isi `model` + `order_number` (dipakai bersama semua unit).
3. **Line** — sudah terisi oleh seed; line tambahan lewat `/line/post`.
4. **Batch (registrasi)** — `/registscan/create`: model WM, line dari rangkaian produksi,
   batch dari saran BATCH.
5. **Scan** — `/scanprod`.
6. **UPH** — belum ada endpoint-nya (`src/routes/uph.js` kosong); kalau perlu, insert manual ke tabel `uph`.

BOM dan registrasi tidak memakai `unit_type`, jadi untuk WM cukup dikosongkan. Scan di line WM
mengikuti recordscan umum; `sn` tetap diisi bersama komponen yang discan.

---

## 5. Alur scan WM yang terverifikasi

Rangkaian WM yang di-seed: `LINE WM ASSY INPUT → LINE WM ASSY PCB → LINE WM PACKING INPUT → LINE WM PACKING OUTPUT`
(tanpa `TESTING`, beda dari AC).

| # | Scan di | Hasil |
|---|---|---|
| 1 | `LINE WM ASSY INPUT` | **201** |
| 2 | langsung `LINE WM PACKING OUTPUT` | **400** `unit terlewat scan kembali di LINE WM ASSY PCB` |
| 3 | `LINE WM ASSY PCB` | **201** |
| 4 | `LINE WM PACKING OUTPUT` lagi | **400** `unit terlewat scan kembali di LINE WM PACKING INPUT` |
| 5 | `LINE WM PACKING INPUT` | **201** |
| 6 | `LINE WM PACKING OUTPUT` | **201** |

Yang divalidasi adalah **stasiun yang terdaftar di batch itu**, bukan daftar seed. Jadi rangkaian
4 stasiun WM dan 6 stasiun AC bisa hidup berdampingan tanpa saling mengganggu.

---

## 6. Jebakan

1. **`unit_type NULL` tidak boleh dibandingkan dengan `=`.** Semua join di `src/routes/rdps.js`
   memakai `IS NOT DISTINCT FROM`:
   ```sql
   AND mdl.unit_type IS NOT DISTINCT FROM rgs.unit_type
   ```
   Dengan `=`, baris WM (`NULL = NULL`) tidak pernah cocok dan unit WM hilang dari dashboard.
   Filter Prisma memakai `unit_type: valueRegist.unit_type` — itu sudah benar untuk `NULL`.
2. **Validasi "unit terlewat scan" bergantung pada `PACKING_OUTPUT_PATTERNS`** (default `PACKING OUTPUT`).
   Kalau tidak ada line yang cocok, validasi **tidak pernah jalan tanpa error apa pun**.
   Pola tidak boleh ikut cocok dengan line packing **input**, atau unit ditolak begitu masuk packing.
   `LINE WM PACKING OUTPUT` sudah cocok dengan pola default, jadi WM tidak perlu ubah `.env`.
3. **Template Excel/upload memakai `pcb_odu`, `pcb_wm`, dan `frame_pcb` sesuai material.** Kolom lama masih diterima dan
   dilaporkan sebagai `ignored_fields`, tapi sebaiknya template diperbarui.
4. **Kolom material (`pcb_idu`, `pcb_odu`, `pcb_wm`, `frame_pcb`) ada di form scan** (form-nya generik, tidak per kategori).
   Isi sesuai BOM; semua scan komponen disimpan bersama `sn` di `recordscan`.
5. **Nama line adalah kunci pencocokan dashboard** (`aln.line` vs `rgs.subline`), jadi simpan selalu
   dengan format `LINE …` uppercase. Baris tanpa prefix `LINE ` tidak akan pernah cocok dengan stasiun
   hasil seed dan batch-nya hilang dari dashboard (INNER JOIN).
6. **PCB WM dan FRAME PCB memakai `recordscan`** seperti komponen lain. Tidak ada line hardcoded atau tabel
   binding khusus; history, count, delete, edit, dan export membaca `recordscan`.

---

## 7. Verifikasi cepat

```bash
curl -s localhost:3001/health          # {"status":"ok",...}
curl -s localhost:3001/ready           # postgres + redis ok (503 kalau ada yang mati)

# kategori dari sumber tunggal
curl -s -b cookie.txt localhost:3001/meta/categories

# master line hasil seed
curl -s -b cookie.txt localhost:3001/line | grep -o "LINE WM [A-Z ]*"
```

Yang diharapkan: 16 baris `line` (12 AC + 4 WM), `/meta/categories` memuat `WASHING MACHINE` dengan
daftar unit kosong, dan scan WM mengikuti tabel di bagian 5.

---

## 8. Catatan / belum selesai

- **`/uph` belum ada endpoint-nya** — halaman UPH sekarang menampilkan "Not Found" dengan benar,
  bukan spinner tanpa akhir.
- Subline belum divalidasi terhadap master `line` (keputusan strict vs normalize masih ditunda).
- Ambang akurasi scan 5% vs pesan lama "50%" — pesan sudah disamakan ke 5%; kalau maksudnya 50%,
  yang diubah adalah perbandingannya, bukan pesannya.
- Belum ada unique constraint di `line.line` dan `users.username`; seed WM karena itu memakai
  pola `findFirst` → `create` (idempotent tanpa `upsert`).
