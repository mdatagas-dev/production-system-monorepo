# API Documentation — Backend AC

Base URL: `http://<host>:<PORT>` (nilai `PORT` di `.env`). Semua request/response JSON (`Content-Type: application/json`).

Untuk frontend beda origin, tambahkan origin lengkap yang diizinkan ke `CORS_ORIGINS` di `.env`, dipisahkan koma, misalnya `CORS_ORIGINS=http://localhost:3000,https://scan.example.com`. Origin harus cocok persis (skema, host, dan port). Jika kosong, hanya request tanpa header `Origin` seperti curl/Postman yang diterima.

---

## 1. Autentikasi (Login / Logout)

Autentikasi pakai **cookie session** (bukan JWT/token). Flow:

1. `POST /auth/login` dengan username + password
2. Server verifikasi ke database → buat `session_id` acak → simpan di Redis (TTL 8 jam, bisa diubah env `SESSION_TTL` dalam detik)
3. Server kirim `Set-Cookie: session_id=...` (HttpOnly, SameSite=Lax)
4. Request berikutnya otomatis membawa cookie → middleware `auth` cek session di Redis
5. Login gagal 5x (per IP) → lockout 10 menit (`429`)

### POST /auth/login

Request:
```json
{
  "username": "lutvi",
  "password": "admin702"
}
```

Response `200`:
```json
{
  "message": "login successful",
  "user": {
    "id": "acb651da-5e88-41d5-9ba3-7b637cecb480",
    "username": "lutvi",
    "roleuser": "superuser",
    "depart": "IT",
    "section": "IT"
  }
}
```
+ `Set-Cookie: session_id=<hex-64>; HttpOnly; Path=/; Max-Age=28800; SameSite=Lax` (ada `; Secure` jika `NODE_ENV=production`)

Kode error:

| HTTP | Kondisi |
|---|---|
| 400 | username atau password kosong |
| 401 | username/password salah |
| 429 | > 5x gagal, tunggu 10 menit |

### POST /auth/logout

Hapus session dari Redis + bersihkan cookie. Response `200`:
```json
{ "message": "logout successful" }
```

### Aturan untuk Frontend

- **Jangan** kirim header `Authorization: Bearer ...` — cukup cookie (otomatis saat `fetch`/axios same-origin, atau `withCredentials: true` bila beda origin).
- Axios: `axios.post('/auth/login', body, { withCredentials: true })`.
- Fetch: `fetch('/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, credentials: 'include' })`.
- Session berlaku 8 jam. Setelah logout atau kadaluarsa, semua endpoint protected → `401 { "message": "Unauthorized - No session" }` → redirect ke halaman login.
- `roleuser`: `superuser` (lihat semua data) / lainnya (hanya data milik sendiri).

---

## 2. Skema Database

### model — Master model AC
| Field | Type | Null | Ket |
|---|---|---|---|
| `id` | UUID | no | PK |
| `brand` | varchar(255) | yes | |
| `model` | varchar(255) | yes | model dasar, tanpa tipe unit |
| `unit_type` | varchar(10) | yes | ditentukan kategori: `AC` → `IDU`/`ODU`/`CASSETTE`/`PORTABLE`; `WASHING MACHINE` → `NULL` |
| `pk` | decimal | yes | |
| `linkimage` | varchar(255) | yes | |
| `product` | varchar | yes | **kategori**: `AC` / `WASHING MACHINE` (disimpan uppercase) |

### bomlist — Daftar BOM per batch
| Field | Type | Null |
|---|---|---|
| `id` | UUID | no (PK) |
| `sn_carton` | varchar(255) | yes |
| `pcb_idu` | varchar(255) | yes |
| `pcb_odu` | varchar(255) | yes |
| `pcb_wm` | varchar(255) | yes |
| `frame_pcb` | varchar(255) | yes |
| `sn_motor` | varchar(255) | yes |
| `sn_accessories` | varchar(255) | yes |
| `order_number` | varchar(255) | yes |
| `po_number` | varchar(255) | yes for new BOM |
| `sn` | varchar(255) | yes |
| `timestamps` | timestamp | yes (default now) |
| `model` | varchar(255) | yes |

### registscan — Registrasi batch produksi
| Field | Type | Null | Ket |
|---|---|---|---|
| `id` | UUID | no | PK |
| `model` | varchar(255) | no | model dasar, tanpa tipe unit |
| `unit_type` | varchar(10) | yes | `IDU`/`ODU`/`CASSETTE`/`PORTABLE`, atau `NULL` untuk kategori tanpa pembagian unit |
| `order_number` | varchar(255) | no | |
| `po_number` | varchar(255) | yes | |
| `subline` | varchar(255) | no | nama line |
| `userid` | varchar(255) | no | |
| `shift` | varchar(255) | yes | "1" / "2" |
| `plan` | int | yes | target produksi |
| `sn`, `sn_carton`, `pcb_idu`, `pcb_odu`, `pcb_wm`, `frame_pcb`, `sn_motor`, `sn_accessories` | varchar | yes | |
| `timestamps` | timestamp | yes | default waktu Jakarta |

### recordscan — Hasil scan unit
| Field | Type | Null | Ket |
|---|---|---|---|
| `id` | UUID | no | PK |
| `id_regist` | varchar(255) | yes | FK logis ke `registscan.id` |
| `sn` | varchar(255) | yes | |
| `sn_carton`, `pcb_idu`, `pcb_odu`, `pcb_wm`, `frame_pcb`, `sn_motor`, `sn_accessories` | varchar(255) | yes | |
| `timestamps` | timestamp | yes | default waktu Jakarta |

> `recordscan` punya index trgm untuk pencarian `id_regist`, index material untuk kolom komponen,
> index SN, dan `timestamps`.

Semua field `timestamps` pada response API memakai waktu Jakarta tanpa suffix timezone:
`YYYY-MM-DD HH:mm:ss`.

### line — Master line produksi
| Field | Type | Null |
|---|---|---|
| `id` | UUID | no (PK) |
| `line` | varchar(255) | yes |

### uph — Target UPH per line+model
| Field | Type | Null | Ket |
|---|---|---|---|
| `id` | UUID | no | PK |
| `model` | UUID | yes | FK → `model.id` |
| `line` | UUID | yes | FK → `line.id` |
| `uph` | int | yes | |

### users — User login
| Field | Type | Null | Ket |
|---|---|---|---|
| `id` | UUID | no | PK |
| `username` | varchar(255) | no | |
| `hash` | varchar(255) | no | bcrypt hash (jangan di-tampilkan) |
| `email` | varchar(255) | no | |
| `roleuser` | varchar(255) | no | `superuser` / lainnya |
| `departement` | varchar(255) | no | |
| `section` | varchar(255) | yes | |

### pin — PIN harian
| Field | Type | Null | Ket |
|---|---|---|---|
| `id` | UUID | no | PK |
| `pin` | int | yes | |
| `date` | date | yes | default now |

---

## 3. Endpoint — Referensi Lengkap

Semua endpoint di bawah butuh cookie `session_id` (hasil login). Header khusus: `idregist` dan `iduser` (lihat tiap route).

Format pagination konsisten di semua list: `{ data: [...], total, currentPages, totalPages }` (kecuali `registscan` pakai `currentPage`).

### /rdps — Record Scan

| Method | Path | Fungsi |
|---|---|---|
| GET | `/rdps/scan` | info regist + total scan + scan terakhir + bomlist |
| GET | `/rdps/dashboard` | agregasi UPH per jam (cache 60s) |
| GET | `/rdps/history` | riwayat scan per regist |
| POST | `/rdps/post` | simpan hasil scan |
| PUT | `/rdps/edit/:id` | edit hasil scan |
| DELETE | `/rdps/delete/:id` | hapus hasil scan |
| GET | `/rdps/total-po-scan` | ringkasan count per model/PO/order |
| GET | `/rdps/export-scan-history` | export riwayat scan |
| GET | `/rdps/export-odf-po-detail` | export detail regist |

### /uph — Target UPH

| Method | Path | Fungsi |
|---|---|---|
| GET | `/uph?keyword=&page=&limit=` | daftar target UPH per model + line |
| POST | `/uph/post` | simpan target; kombinasi model + line yang sudah ada diperbarui |
| DELETE | `/uph/delete/:id` | hapus target |

`POST` dan `DELETE` hanya untuk `superuser`. Nilai `uph` wajib bilangan bulat lebih dari 0.

**GET /rdps/scan**
Header: `idregist: <uuid>`
```
200 { "validation": {registscan}, "total": int, "last": {recordscan|null}, "bomlist": [...] }
404 { "error": "tidak ada id regist" }   // idregist kosong / tidak ditemukan
```

**GET /rdps/dashboard**
Query: `keyword` (opsional; nama line, mis. `LT1`).
```
200 { "data": [ { "model": "...", "uph": [ { "time": 7, "record": "12" }, ...24 jam ], "suph": int, "total": int } ], "subline": [...] }
```

**GET /rdps/history**
Header: `idregist`. Query: `page`, `limit`, `keyword`.
```
200 { "data": [recordscan...], "validation": {registscan}, "currentPages": int, "total": int, "totalPages": int }
```

**POST /rdps/post**
Body normal (semua material opsional, `sn` wajib):
```json
{
  "id_regist": "uuid",
  "sn": "ABC123",
  "sn_carton": "",
  "pcb_idu": "",
  "pcb_odu": "",
  "pcb_wm": "",
  "frame_pcb": "",
  "sn_motor": "",
  "sn_accessories": ""
}
```
Untuk scan WM PCB ASSY, kirim field komponen `pcb_wm` dan `frame_pcb` bersama `sn` seperti komponen lain. Server menyimpan semuanya dalam satu baris `recordscan`.

Validasi scan normal: SN karakter `%$#@!%*^` → 400; double scan di line yang sama → 400; unit terlewat stasiun sebelumnya → 400; akurasi scan < 5% vs regist → 400.

Barcode validation checks every configured scan field before rejecting a request. When multiple fields fail, the existing `400 { "error": "..." }` response contains one message per invalid field, separated by newline characters (`\n`). This also applies to barcode validation during scan edits. Duplicate, station, and weight checks retain their existing responses.

Hanya kolom di atas yang diproses. Kolom lain diabaikan (tidak lagi membuat request gagal) dan namanya dikembalikan di `ignored_fields` supaya header template yang salah kelihatan. `pn_carton` juga diabaikan tapi tidak dilaporkan.

`unit terlewat stasiun sebelumnya` dihitung dari batch itu sendiri: setiap `<subline>` yang terdaftar untuk `order_number` + `model` + `po_number` + `unit_type` yang sama harus sudah punya scan untuk SN ini. Pengecekan ini hanya dijalankan di line packing output — lihat `PACKING_OUTPUT_PATTERNS` di bagian Catatan.
```
201 { "message": "Data Added Successfully", "data": {recordscan}, "unit": {...}, "brand": "...", "po": "...", "odf": "...", "model": "...", "ignored_fields": ["sn_box"] }
```
`ignored_fields` hanya muncul kalau ada kolom yang tidak dikenal.

**PUT /rdps/edit/:id**
Body: `{ "id_regist", "sn", "sn_carton", "pcb_idu", "pcb_odu", "pcb_wm", "frame_pcb", "sn_motor", "sn_accessories" }`
```
200 { "message": "data update successful", "data": {recordscan} }
400 { "error": "Double scan di satu regist" }
```

**DELETE /rdps/delete/:id**
```
200 { "result": {recordscan}, "message": "Deleted Succesfully" }
401 { "error": "Id tidak terbaca di server" }
```

**GET /rdps/total-po-scan**
Query: `page` (1), `limit` (10), `keyword`.
```
200 { "data": [ { "model", "unit_type", "order_number", "po_number", "subline", "countsubline": int, "index": int } ], "total", "currentPages", "totalPages" }
```
Di-group per `(model, unit_type, subline, po_number, order_number)` — IDU dan ODU selalu jadi baris terpisah.
```

**GET /rdps/export-scan-history**
Query (opsional): `model`, `order_number`, `po_number`, `subline`, `unit_type`.
```
200 { "data": [ { "registTime": "2026-08-22 10:30:00", "model", "po_number", "order_number", "subline", "scanTime", "sn", "sn_motor", "pcb_idu", "pcb_odu", "pcb_wm", "frame_pcb", "sn_accessories", "sn_carton" } ] }
```

**GET /rdps/export-odf-po-detail**
Query (opsional): `model`, `order_number`, `po_number`, `subline`.
```
200 { "data": [ { "timestamps", "model", "order_number", "po_number", "subline", "countsubline": int } ] }
```

### /registscan — Registrasi Batch

| Method | Path | Fungsi |
|---|---|---|
| GET | `/registscan` | list registrasi (superuser: semua; lainnya: punya sendiri) |
| GET | `/registscan/checkregist` | regist yang plan belum terpenuhi |
| POST | `/registscan/post` | buat registrasi |
| PUT | `/registscan/edit/:id` | edit registrasi |
| DELETE | `/registscan/delete/:id` | hapus registrasi |

**GET /registscan**
Query: `page` (1), `limit` (10), `keyword` (model/id/order/po/subline).
```
200 { "data": [ { ...registscan, "total": int, "index": int } ], "total", "currentPage", "totalPages" }
```

**GET /registscan/checkregist**
Header: `iduser`.
```
200 { "data": [ { "id", "model", "unit_type", "plan", "total": int } ] }
```

**POST /registscan/post**
Body:
```json
{
  "model": "AN05CDG", "unit_type": "IDU", "order_number": "...", "po_number": "...",
  "subline": "...", "userid": "...", "shift": "1", "plan": 100,
  "sn": "...", "sn_motor": "...", "pcb_odu": "...", "pcb_wm": "...",
  "frame_pcb": "...", "sn_accessories": "...", "sn_carton": "...", "pcb_idu": "..."
}
```
`model` berisi **model dasar** (tanpa `(IDU)`/`(ODU)`) — tipe unit dikirim terpisah di `unit_type`
(`IDU`/`ODU`/`CASSETTE`/`PORTABLE`, atau kosong untuk kategori tanpa pembagian unit seperti Washing Machine).

Kombinasi `model` + `unit_type` harus terdaftar di master model (`/model`); kalau tidak, registrasi ditolak `400`.
Ini juga yang memastikan `unit_type` cocok dengan kategorinya.
```
201 { "message": "Data Added Successfully", "result": {registscan} }
400 { "error": "Harap isi field: model, order_number" }   // field wajib kosong
400 { "error": "Model AN05CDG (IDU) tidak terdaftar di master model" }
400 { "error": "plan harus berupa angka bulat >= 0" }
404 { "error": "Batch tidak ada di bomlist" }
```

**PUT /registscan/edit/:id** — body sama dengan post. **DELETE /registscan/delete/:id** — `200 { "message": "Deleted Successfully", "result": {...} }`.

### /model — Master Model

| Method | Path | Fungsi |
|---|---|---|
| GET | `/model` | list model + pagination |
| POST | `/model/post` | tambah model |
| POST | `/model/upload` | upload foto model -> `{ url }` |
| PUT | `/model/edit/:id` | edit model |
| DELETE | `/model/delete/:id` | hapus model |

**GET /model** — Query: `page` (1), `limit` (10), `keyword`, `product` (filter kategori, mis. `WASHING MACHINE`).
```
200 { "data": [ { "id", "brand", "model", "pk", "linkimage", "product", "index" } ], "total", "currentPages", "totalPages" }
```

**POST /model/post**
Body: `{ "brand", "model", "unit_type", "pk", "linkimage", "product" }`

`product` = **kategori** dan wajib: `AC` atau `WASHING MACHINE` (dinormalisasi uppercase). `unit_type` harus
sesuai kategori — `AC` → `IDU` / `ODU` / `CASSETTE` / `PORTABLE`, `WASHING MACHINE` → kosong (`NULL`). Satu model dasar
boleh punya beberapa baris, satu per tipe unit.
```
200 { "message": "Data berhasil ditambah", "data": {model} }
400 { "error": "product harus salah satu dari: AC, WASHING MACHINE" }
400 { "error": "unit_type untuk kategori AC harus salah satu dari: IDU, ODU, CASSETTE, PORTABLE" }
400 { "error": "kategori WASHING MACHINE tidak memakai unit_type" }
500 { "error": "Double Model" }   // kombinasi model + unit_type + product sudah ada
```

**PUT /model/edit/:id** — Body: `{ "brand", "model", "unit_type", "pk", "linkimage", "product" }`
```
201 { "id", "brand", "model", "pk", "linkimage", "product" }
```

**POST /model/upload** — foto model dikirim sebagai byte file mentah (bukan
multipart/JSON): header `Content-Type: image/jpeg|png|gif|webp`, body = file,
maksimal 5MB. Wajib session login (middleware `/model`). File divalidasi
tanda tangan byte-nya, disimpan di `uploads/models/<uuid>.<ext>`, dan
`linkimage` diisi dengan path relatif hasilnya.
```
200 { "url": "/uploads/models/<uuid>.png" }
400 { "error": "Foto harus berupa jpg, png, gif, atau webp" }
400 { "error": "File kosong" }
400 { "error": "Isi file bukan gambar yang valid" }
413 { "error": "Payload terlalu besar" }
```
File disajikan publik lewat `GET /uploads/models/<nama>` (static). `PUT
/model/edit/:id` tanpa field `linkimage` mempertahankan foto lama (Prisma
menganggap `undefined` = tidak diubah).

**DELETE /model/delete/:id** — `200 { "result": {...}, "message": "Deleted Succesfully" }`

### /line — Master Line

| Method | Path | Fungsi |
|---|---|---|
| GET | `/line` | list line |
| POST | `/line/post` | tambah line (disimpan uppercase) |
| DELETE | `/line/:id` | hapus line |

Body `POST`: `{ "line": "line odu testing" }` → simpan `LINE ODU TESTING`.

`LINE ODU REFRIGERANT` is included in the master line seed. Like other lines, registration create/edit accepts optional barcode samples. Scanning and Excel templates include only the populated samples; fill only SN for SN-only refrigerant scanning. Refrigerant scans participate in duplicate and missed-station checks when the line is registered for the batch.
```
200 { "message": "success", "data": [...] }        // GET
201 { "message": "Line created successfully", "data": {line} }
400 { "error": "Line already exists" }
200 { "message": "Line deleted successfully", "data": {line} }
```

### /users — Manajemen User

| Method | Path | Fungsi |
|---|---|---|
| GET | `/users` | list user |
| POST | `/users/regist` | daftar user |
| PUT | `/users/update/:id` | update user |
| DELETE | `/users/delete/:id` | hapus user |

**GET /users** — Query: `page` (1), `limit` (10), `keyword`.
Response tidak pernah menyertakan `hash` atau `password`.
```
200 { "data": [ { "id", "username", "email", "roleuser", "departement", "section", "index" } ], "total", "currentPages", "totalPages" }
```

**POST /users/regist**
Body: `{ "username", "password", "email", "roleuser", "departement", "section" }`
```
201 { "message": "Registration successful", "user": {...} }
400 { "error": "username are already registered" }
```

**PUT /users/update/:id** — Body: `{ "username", "password", "email", "roleuser", "departement", "section" }` (`password` kosong = tidak diganti).
```
201 { "message": "Updated success", "result": {...} }
400 { "error": "Username sudah di gunakan" }
```

### /pin — PIN Harian

| Method | Path | Fungsi |
|---|---|---|
| GET | `/pin` | list PIN per tanggal |
| POST | `/pin/post` | set PIN untuk tanggal |
| POST | `/pin/compare` | validasi PIN hari ini |
| DELETE | `/pin/delete/:id` | hapus PIN |

**GET /pin**
```
200 { "message": "data berhasil", "data": [ { "id", "pin": int, "date": "2026-08-22" } ] }
```

**POST /pin/post** — Body: `{ "date": "2026-08-22", "pin": 1234 }`
```
200 { "message": "Simpan data berhasil", "result": { "id", "pin": int, "date" } }
500 { "error": "Tanggal sudah tersedia" }
```

**POST /pin/compare** — Body: `{ "pin": 1234 }`
```
200 true
400 { "error": "Pin tidak sesuai" }
```

### /meta — Referensi

| Method | Path | Fungsi |
|---|---|---|
| GET | `/meta/categories` | daftar kategori produk + unit_type yang sah per kategori |

**GET /meta/categories** — butuh session (sama seperti endpoint protected lain).
```
200 { "data": { "AC": ["IDU", "ODU", "CASSETTE", "PORTABLE"], "WASHING MACHINE": [] } }
```
Sumber tunggal daftar ini adalah `CATEGORIES` di `lib/input.js`; frontend mengambil lewat endpoint ini.

### /bomlist — Master BOM

| Method | Path | Fungsi |
|---|---|---|
| GET | `/bomlist` | list bomlist + pagination |
| POST | `/bomlist/post` | tambah bomlist |
| PUT | `/bomlist/edit/:id` | edit bomlist |
| DELETE | `/bomlist/delete/:id` | hapus bomlist |

**GET /bomlist** — Query: `page` (1), `limit` (10), `keyword` (cari semua kolom SN + model + order_number + po_number).
```
200 { "data": [ { "id", "sn_carton", "pcb_idu", "pcb_odu", "pcb_wm", "frame_pcb", "sn_motor", "sn_accessories", "order_number", "po_number", "sn", "timestamps", "model" } ], "total", "currentPages", "totalPages" }
```

**POST /bomlist/post** — Body: `{ "sn_carton", "pcb_idu", "pcb_odu", "pcb_wm", "frame_pcb", "sn_motor", "sn_accessories", "order_number", "po_number", "sn", "model" }` (`po_number` wajib untuk BOM baru).
```
200 { "message": "success", "data": {bomlist} }
```

### Probes (tanpa auth)

Dua endpoint ini tidak butuh session, dipakai supervisor (pm2/nginx) dan bukan untuk frontend.

| Method | Path | Fungsi |
|---|---|---|
| GET | `/health` | liveness: proses hidup, tanpa menyentuh Postgres/Redis |
| GET | `/ready` | readiness: cek Postgres & Redis benar-benar bisa dipakai |

```
200 /health { "status": "ok", "uptime": 123 }
200 /ready  { "status": "ready", "checks": { "postgres": "ok", "redis": "ok" } }
503 /ready  { "status": "not ready", "checks": { "postgres": "unavailable", "redis": "ok" } }
```

`/ready` sengaja 503 kalau ada dependency yang mati, supaya load balancer berhenti mengirim request ke instance itu. `/health` tetap 200 selama proses hidup, supaya dependency yang sedang down tidak membuat pm2 me-restart proses tanpa henti.

---

## 4. Kode Error Umum

| HTTP | Arti | Cara handle frontend |
|---|---|---|
| 400 | Bad request / validasi gagal | tampilkan `error` |
| 401 | Session invalid / belum login | redirect ke `/login` |
| 404 | Data tidak ditemukan | tampilkan pesan |
| 429 | Rate limit (login) | tunggu 10 menit |
| 500 | Server error | pesan generik |

Format error: `{ "error": "<pesan>" }` (kecuali `/auth` punya `message` di beberapa case).

Semua route yang tidak dikenal dijawab JSON `404 { "error": "Not Found" }`. Body JSON yang rusak dijawab `400 { "error": "Body bukan JSON yang valid" }`, dan body yang melebihi 5 MB dijawab `413`.

## 5. Catatan

- Target dashboard dapat diatur lewat halaman `/uph`; dashboard tetap membacanya lewat `/rdps/dashboard`.
- Kategori produk disimpan di kolom `model.product` (`AC` / `WASHING MACHINE`) dan menentukan `unit_type` yang sah. Menambah kategori baru = menambah entri di `CATEGORIES` (`lib/input.js`) — frontend mengambil daftarnya via `GET /meta/categories`, jadi tidak perlu ubah frontend.
- `model` selalu menyimpan model dasar; tipe unit ada di kolom `unit_type`. Baris dashboard dilabeli `"<model> (<unit_type>)"`, dan hanya `"<model>"` kalau `unit_type` `NULL`.
- UPH dihitung per tipe unit: `uph` menunjuk ke baris `model` tertentu, jadi IDU, ODU, CASSETTE, dan PORTABLE punya target masing-masing.
- BOM (`bomlist`) dikunci oleh model dasar + `order_number`, dipakai bersama IDU & ODU.
- Semua field SN disimpan uppercase.
- `users.hash` tidak dikembalikan oleh endpoint user.
- **`PACKING_OUTPUT_PATTERNS`** (env, default `PACKING OUTPUT`) menentukan line mana yang dianggap stasiun terakhir, tempat pengecekan "unit terlewat scan" dijalankan. Isinya pola nama dipisah koma, dicocokkan dengan `includes` (huruf besar/kecil tidak dibedakan). Setel sesuai nama line di master, mis. `PACKING IDU OUT,PACKING ODU OUT`. **Pola harus cocok hanya dengan line packing output**, bukan packing input — kalau ikut cocok dengan packing input, unit akan ditolak saat baru masuk packing karena stasiun setelahnya belum discan. Kalau tidak ada line yang cocok, pengecekan tersebut tidak pernah berjalan.
- `pcb_wm` dan `frame_pcb` mengikuti alur scan biasa: disimpan pada `recordscan` bersama field komponen lain dan tetap memerlukan `sn`.
- Backend menutup HTTP, Prisma, dan Redis saat menerima `SIGTERM`/`SIGINT` (maksimal 10 detik, setelah itu keluar paksa).

## Role transition (2026-11-17)

New account forms use only `roleuser`: `admin`, `ENG`, `IT`, `ppc`, or `QC` (case insensitive). Admin replaces superuser privileges, including UPH writes and visibility of all registration records. Repair accepts QC or Admin. Department and section are no longer required in account request bodies; their database columns remain for compatibility. Legacy `user` accounts resolve through their existing department; legacy `superuser` resolves to Admin. New explicit roles override legacy department values. This change does not add role guards to every API route.

## Account full name (2026-11-17)

Account create/update requests require `fullname` (trimmed, nonempty, at most 255 characters) instead of email. The username remains the login identifier. Login sessions now include `fullname`; account lists search full name. Existing email data remains stored for compatibility but is no longer edited by this API. Apply the `20261117090000_user_fullname` migration before releasing the updated apps, then run `npx prisma generate`. Existing accounts have a nullable full name until updated; clients display `Pengguna` for missing names. Sign in again after changing a name to refresh the browser/session identity.

## Account password reset

`POST /users/reset-password/:id` requires an authenticated Admin or IT session. Resets the target account to the configured application default `Minimal8@`, stored as a bcrypt hash, without changing other account fields. Returns 200 on success, 400 for invalid UUID, 403 for disallowed role, 404 for a missing account, and 500 for unexpected failures. The response never includes the hash. Existing sessions remain active.

PIN creation (`POST /pin/post`) accepts only 1–5 decimal digits, as a string or integer. Invalid values return 400 before database access. PIN storage remains numeric.
