# Button Component Reference

Tombol bersama untuk seluruh aplikasi: `src/components/common/Button.jsx`.

## Kenapa tidak memakai class `btn` DaisyUI

Tema DaisyUI `corporate` di `src/app/globals.css` menimpa `--color-primary`,
sehingga `btn-primary` render biru DaisyUI (`oklch(0.58 0.158 241.966)`), bukan
navy brand `#20277D` yang diwajibkan `DESIGN.md`. Karena itu `Button` memakai
Tailwind murni dengan nilai hex literal — pola yang sama dipakai
`src/components/layout/Header.jsx` dan `Sidebar.jsx`.

Jangan menambahkan class `btn`/`btn-*` pada tombol baru.

## Import

```javascript
import Button from "@/components/common/Button";
```

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `variant` | String | `"primary"` | `primary`, `secondary`, `danger`, `ghost` |
| `size` | String | `"md"` | `md` (44px), `sm` (36px) |
| `href` | String | - | Render sebagai `next/link`. Diabaikan saat disabled/loading |
| `type` | String | `"button"` | Tipe tombol HTML |
| `icon` | Component | - | Ikon lucide-react, dirender di kiri teks |
| `iconOnly` | Boolean | `false` | Tombol persegi; `children` jadi `aria-label` + tooltip |
| `tooltip` | String | - | Teks tooltip. Default: `children` saat `iconOnly` |
| `isLoading` | Boolean | `false` | Spinner + disabled + `aria-busy` |
| `disabled` | Boolean | `false` | Nonaktif |
| `fullWidth` | Boolean | `false` | Lebar penuh |
| `className` | String | `""` | Kelas tambahan |

## Varian

- `primary` — aksi utama. Navy `#20277D`, hover `#191F64`, teks putih.
- `secondary` — aksi sekunder/netral. Putih, border `line-strong`.
- `danger` — aksi merusak. Memakai `danger-ink` (`#C0453F`), **bukan** `danger`
  (`#E5645E`): teks putih di atas merah terang tidak memenuhi kontras 4.5:1.
- `ghost` — aksi tersier tanpa latar.

## Ukuran

Tinggi dikunci dalam px absolut (`h-[44px]` / `h-[36px]`), bukan `h-11`/`h-9`.
Proyek memakai `html { font-size: 106.25% }`, sehingga tinggi berbasis rem akan
render 46.75px dan melanggar spesifikasi 44px di `DESIGN.md`. Ukuran font tetap
memakai rem agar mengikuti zoom browser.

## Contoh

```jsx
<Button href="/bomlist/create" icon={Plus}>Create</Button>
<Button variant="secondary" size="sm" icon={Eye} href={`/bomlists/${id}`}>Detail</Button>
<Button variant="danger" icon={Trash2} onClick={handleDelete}>Delete</Button>
<Button type="submit" isLoading={saving}>Save</Button>
<Button variant="secondary" size="sm" icon={ScanBarcode} iconOnly>Scan</Button>
```

## Tooltip

`src/components/common/Tooltip.jsx` dirender lewat **portal** ke `document.body`
dengan `position: fixed`. Ini disengaja: DataTable membungkus tabel dalam
`overflow-x-auto`, yang terkomputasi jadi `overflow-y: auto` juga, sehingga
tooltip absolute di dalam sel tabel akan terpotong.

Tooltip muncul saat hover **dan** focus keyboard, lalu tertutup saat Escape,
scroll, atau resize. Memakai `pointer-events-none` agar tidak menghalangi klik.

Tombol `iconOnly` otomatis mendapat tooltip dari `children`, jadi cukup:

```jsx
<Button icon={Pencil} iconOnly size="sm" variant="secondary">Edit</Button>
```

## Wrapper Siap Pakai

`src/components/btn/` adalah pembungkus tipis di atas `Button`, dipertahankan
agar pemakai lama tidak perlu diubah:

| Komponen | Props | Hasil |
|---|---|---|
| `BtnCreate` | `url`, `children` | primary + ikon Plus |
| `BtnEdit` | `url`, `size`, `iconOnly`, `children` | secondary + ikon Pencil |
| `BtnDetail` | `url`, `onClick`, `size`, `iconOnly`, `children` | secondary + ikon Eye |
| `BtnBack` | `url`, `children` | secondary + ikon ArrowLeft |
| `BtnDelete` | `onClick`, `size`, `iconOnly`, `isLoading`, `disabled` | danger + ikon Trash2 |

`BtnEdit`, `BtnDetail`, dan `BtnDelete` default `iconOnly` karena dipakai di
kolom aksi DataTable. Di luar tabel (mis. header halaman detail), set
`iconOnly={false}` agar labelnya tampil.
| `BtnSave` | `isLoading`, `disabled`, `fullWidth` | submit primary + ikon Check |

## Catatan

- Di dalam `<form method="dialog">`, tombol native default `type="submit"`
  (menutup dialog) sedangkan `Button` default `type="button"`. Set
  `type="submit"` eksplisit bila perilaku penutupan dialog diperlukan.
- `href` diabaikan saat `disabled`/`isLoading` dan komponen jatuh ke `<button>`
  asli, karena anchor nonaktif tetap bisa difokus dan tidak diumumkan disabled.
- `BtnDetail` tanpa `url` (cukup `onClick`) merender `<button>` biasa — dipakai
  `ModelClient` untuk membuka modal detail di tempat, bukan pindah halaman.
