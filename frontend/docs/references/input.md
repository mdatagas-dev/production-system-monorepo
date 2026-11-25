# Input Component Reference

Kontrol form bersama: `src/components/common/Input.jsx`,
`src/components/common/Select.jsx`, dan pembungkus label
`src/components/common/Field.jsx`.

Acuan gaya: form login dan search box DataTable.

## Kenapa tidak memakai class `input` / `select` DaisyUI

Alasan sama seperti `Button` (lihat `button.md`): tema DaisyUI `corporate`
menimpa token warna, dan proyek memakai `html { font-size: 106.25% }` sehingga
tinggi berbasis rem (`h-11`, `h-[2.75rem]`) render 46.75px — melanggar
spesifikasi 44px di `DESIGN.md`. Tinggi karena itu dikunci px absolut.

## Import

```javascript
import Input from "@/components/common/Input";
import Select from "@/components/common/Select";
import DatePicker from "@/components/common/DatePicker";
```

## Props

Berlaku untuk `Input` dan `Select`; prop lain diteruskan ke elemen aslinya.

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `label` | String | - | Label di atas kontrol. Tanpa ini, isi `aria-label` |
| `id` | String | auto | Dibuat otomatis via `useId` bila kosong |
| `size` | String | `"md"` | `md` (44px), `sm` (36px) |
| `error` | String | - | Pesan error; memberi border merah + `aria-invalid` |
| `hint` | String | - | Teks bantuan di bawah kontrol |
| `required` | Boolean | `false` | Menampilkan bintang merah |
| `fieldClassName` | String | `""` | Kelas untuk wrapper (mis. lebar kolom) |
| `className` | String | `""` | Kelas untuk elemen kontrol |
| `searchable` | Boolean | `false` | (`Select`) Saat dibuka, field select berubah jadi input pencarian |
| `searchPlaceholder` | String | `"Cari..."` | (`Select`) Placeholder input pencarian saat select terbuka |

`Input` dengan `type="password"` otomatis menampilkan toggle lihat/sembunyikan
(ikon lucide `Eye`/`EyeOff`) lengkap dengan `aria-label` dan `aria-pressed`.

## Aksesibilitas

`Field` selalu menyambungkan `htmlFor` ke `id` kontrol, dan menautkan pesan
error lewat `aria-describedby`. Sebelumnya banyak form memakai
`<label htmlFor="">` yang tidak terhubung ke input mana pun.

Untuk kontrol tanpa label visible (mis. search DataTable, input inline),
gunakan `aria-label`.

## Contoh

```jsx
<Input label="Username" name="username" placeholder="Masukkan username" required />
<Input label="Kata sandi" name="password" type="password" required />
<Input aria-label="Cari data" placeholder="Cari data..." fieldClassName="max-w-xs" />
<Input label="Berat" type="number" step="0.0001" error={errors.weight} />

<Select label="Line" name="line" required>
  <option value="">Pilih line</option>
  {lines.map((l) => <option key={l.id} value={l.id}>{l.line}</option>)}
</Select>
```

## Select dan DatePicker custom

`<select>` dan `<input type="date">` native memakai popup bawaan browser yang
tidak bisa di-style. Keduanya diganti kontrol custom:

- `Select` — tombol `role="combobox"` + `role="listbox"`.
- `DatePicker` — tombol + kalender (Senin-pertama, Bahasa Indonesia).

**Keduanya tetap menyimpan elemen form asli** (`<select>` / `<input type="date">`)
dalam keadaan tersembunyi. Ini wajib: semua form di repo ini submit lewat
`new FormData(e.target)`, dan handler `onChange` membaca `event.target.value`.
Dengan pola ini, kode pemanggil tidak perlu diubah sama sekali.

Mendukung controlled (`value`) maupun uncontrolled (`defaultValue`).

### Keyboard

`Select`: `ArrowDown`/`ArrowUp` buka & pindah, `Enter`/`Space` pilih, `Escape`
tutup, `Tab` menutup lalu pindah fokus.
`DatePicker`: `Escape` menutup kalender.

### Pencarian (`searchable`)

Prop `searchable` membuat field select berubah menjadi input pencarian begitu
dropdown dibuka — tidak ada kotak terpisah di dalam popup. Lebar field dibekukan
pada lebar tombol tertutup saat dibuka, jadi tidak ada lompatan lebar (input
teks bawaan browser punya lebar intrinsic ~20ch). Filter
case-insensitive terhadap label opsi; query di-reset setiap popup ditutup.
Saat input pencarian aktif: `ArrowDown`/`ArrowUp` memindah sorotan,
`Enter` memilih, `Space` mengetik spasi (bukan memilih), `Escape` menutup
dan mengembalikan fokus ke trigger. Mengetik huruf saat trigger tertutup
langsung membuka popup dengan huruf tersebut sudah terisi di kolom pencarian.

Gunakan untuk **Model, Line, dan pilihan BOM pada form scanning** (input form maupun filter DataTable,
tandai kolom dengan `searchable: true`) — opsi lain seperti product, unit
type, role, OKE/NO, baud rate, dan items-per-page tidak perlu pencarian.
Logika filter ada di `src/lib/selectSearch.mjs` (diuji
`node --test test/select-search.test.mjs`).

### Props tambahan

| Prop | Komponen | Description |
|------|----------|-------------|
| `placeholder` | `Select`, `DatePicker` | Teks saat belum ada pilihan |
| `min` / `max` | `DatePicker` | Batas tanggal (`YYYY-MM-DD`); di luar batas dinonaktifkan |

### Helper kalender

Logika tanggal ada di `src/lib/calendar.mjs` agar bisa diuji tanpa DOM
(`node --test test/calendar.test.mjs`). Tanggal diperlakukan sebagai string
`YYYY-MM-DD`, **bukan** objek `Date`, supaya harinya tidak bergeser karena
timezone browser — aplikasi ini menampilkan waktu pabrik WIB sementara klien
bisa berada di zona lain.

## Input Number

Panah atas/bawah bawaan browser disembunyikan secara global di
`src/app/globals.css`. Panah itu mudah tertekan tidak sengaja (terutama saat
scroll di atas field). Mengetik dan panah keyboard tetap berfungsi.

## Token Kontrol

`Input` mengekspor `CONTROL_BASE`, `CONTROL_SIZE`, dan `controlBorder(invalid)`
untuk kasus yang tidak bisa memakai `Field` — yaitu kontrol dengan label di
samping atau yang sudah dibungkus `<label>` sendiri. Dipakai oleh selector
items-per-page di DataTable dan halaman `tools/serial-debug`.

## File Upload

`formModel` (foto model) memakai `input type="file"` yang digaya seperti input
teks biasa — tinggi 48px, radius 12px, border `outline`, tombol "Pilih file"
bawaan browser di-styling pill (`file:rounded-full file:bg-secondary-container`)
— bukan dropzone besar. Pratinjau foto tampil sebagai thumbnail kecil
(`h-12 w-16`) di **sebelah kanan** input dalam satu baris, jadi field foto
tetap satu sel grid dan baris form tetap 3 input.

- `<input name="image">` asli ikut `FormData`; halaman create/edit mengirimnya
  dulu ke `POST /model/upload` (`src/lib/uploadImage.js`) lalu menyimpan
  path hasilnya sebagai `linkimage`.
- Tanpa file baru (edit), `linkimage` tidak ikut di body sehingga foto lama
  dipertahankan.
- Preview di-reset ke foto tersimpan lewat `resolveImageUrl` bila pemilihan
  dibatalkan.

## Catatan

- `ref` diteruskan lewat props (React 19), jadi `<Input ref={snRef} />` tetap
  memberi akses ke elemen `<input>` asli. Ini dipakai alur scan di
  `formRecord.jsx` dan sudah diverifikasi di browser.
- Halaman detail (`bomlist/[id]`, `scannings/[id]`) menampilkan
  nilai read-only, bukan kontrol form, jadi memakai `<p>` bukan `<label>`.
  Detail Model bukan halaman lagi — tampil sebagai modal di
  `ModelClient` dan juga memakai `<p>` read-only.

## Scanning BOM selection

The scanning create/edit form selects an active BOM after the model/unit is chosen.
Options show `Batch … · PO …` and support searching either value. Batch and PO
Number are read-only fields derived from that selection and keep the existing API
payload names. Changing the base model clears the selection; switching unit types
within the same model preserves it because BOMs are shared across units. Existing
registrations match the exact model/batch/PO tuple. If that BOM is no longer active,
the user must select an active BOM before saving. Missing and failed BOM loads
show guidance instead of accepting a manually typed batch/PO.
