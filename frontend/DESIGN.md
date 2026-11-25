# Design System — GAS Production System

Panduan implementasi UI GAS Production System Frontend. Nilai mengikuti kode saat ini, bukan estimasi screenshot.

## Prinsip

- Bersih, sederhana, ruang putih cukup; hierarki melalui tipografi, border, dan elevasi.
- Warna berasal dari token sistem. Semua peran warna diturunkan dari brand source color `#20277D`.
- Brand: **GAS PRODUCTION (AC)**, source color navy `#20277D`. Jangan gunakan identitas lain untuk branding.
- Pertahankan perubahan pengguna. Jangan mengembalikan elemen yang sudah dihapus.
- Jangan menambah dekorasi, panel, atau fitur yang tidak diminta.
- Catatan perubahan baru ditulis di `docs/history/` setelah pemeriksaan sesuai `AGENTS.md`.

## Warna

Sumber token: `src/app/globals.css`, menggunakan Tailwind CSS v4 `@theme`, dengan override pada `:root[data-theme="dark"]` dan `@media (prefers-color-scheme: dark)`.

| Token | Light | Dark | Penggunaan |
| --- | --- | --- | --- |
| `primary` | `#20277D` | `#3B5BF5` | Tombol utama, pilihan bahasa/tema aktif, grafik |
| `secondary` | `#6695FF` | `#80A8FF` | Aksen grafik sekunder |
| `primary-hover` | `#191F64` | `#324ED9` | Hover tombol utama |
| `primary-ink` | `#20277D` | `#7998FF` | Link, ikon aksen, border fokus |
| `primary-soft` | `#EEF3FF` | `#1E2646` | Latar aksen lembut |
| `on-primary` | `#FFFFFF` | `#FFFFFF` | Teks di atas primary |
| `app` | `#F0F3FA` | `#10121A` | Canvas aplikasi |
| `surface` | `#FFFFFF` | `#181B26` | Card, input, panel form |
| `sidebar` | `#F7F9FD` | `#141620` | Permukaan sidebar |
| `subtle` | `#EDF1F9` | `#212534` | Permukaan sekunder |
| `line` | `#E2E5EE` | `#262B3A` | Pemisah |
| `line-strong` | `#CBD0DE` | `#363D52` | Border input dan kartu |
| `ink` | `#161A26` | `#F1F3F9` | Teks utama |
| `ink-soft` | `#555C6E` | `#9EA6B8` | Label, deskripsi |
| `ink-muted` | `#8890A4` | `#6B7388` | Placeholder, ikon pasif |
| `success` | `#16C2B8` | `#20C997` | Status sukses |
| `warning` | `#F0A23B` | `#F59F00` | Peringatan |
| `danger` | `#E5645E` | `#F87171` | Border error |
| `danger-ink` | `#C0453F` | `#FCA5A5` | Pesan error, bintang wajib |

Gunakan `bg-primary text-on-primary` untuk tombol utama.
Gunakan `text-primary-ink` untuk link di atas putih, bukan `text-primary`.
Teks putih di atas primary memiliki kontras sekitar 12.6:1 (light) dan 5.2:1 (dark), memenuhi WCAG AA. Secondary hanya untuk aksen, bukan teks kecil di atas putih atau latar tombol dengan teks putih.

### Dark Theme

Implementasi mengikuti `prefers-color-scheme`, dengan override manual lewat atribut `data-theme` pada `<html>`:

```css
:root,
:root[data-theme="light"] { /* light roles */ }

@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) { /* dark roles */ }
}

:root[data-theme="dark"] { /* dark roles */ }
```

## Tipografi

- Font: **Plus Jakarta Sans**, dimuat melalui `next/font/google` di `src/app/layout.js`.
- Fallback: system sans-serif; variabel font `--font-jakarta`.
- Skala seluruh proyek: `html { font-size: 106.25%; }` di `src/app/globals.css`.
- Pada pengaturan browser default 16px, `1rem = 17px`: naik **6,25%**.
- Gunakan `rem` untuk ukuran font; jangan menambah pembesaran per halaman.
- Pertahankan preferensi ukuran font browser.
- Gunakan sentence case; jangan kapitalisasi seluruh teks biasa.

## Layout & Geometri

### Spacing System

4px-based scale:

```
2px   (xs)
4px   (sm)
8px   (base)
12px  (md)
16px  (lg)
20px  (xl)
24px  (2xl)
32px  (3xl)
40px  (4xl)
48px  (5xl)
```

Padding halaman hanya dari `<main>` di `MainLayout` (`p-4 md:p-6`). Setiap halaman di dalam shell membungkus kontennya dengan `PageContainer` (`src/components/layout/PageContainer.jsx`).

### Shape Scale

Token Material Design 3:

```css
--radius-xs: 4px;
--radius-sm: 8px;
--radius-md: 16px;
--radius-lg: 20px;
--radius-xl: 24px;
--radius-2xl: 28px;
--radius-pill: 9999px;
--radius-full: 9999px;
```

Aturan penggunaan:
- **Tombol, chip, switcher, pagination:** radius `full` (`rounded-full`, 9999px).
- **Modal dialog dan card container utama:** radius `2xl` / 28px (`rounded-[28px]`).
- **Input dan field form:** radius `md` / 16px (`rounded-2xl` atau `rounded-xl`).
- **Menu dan card compact:** radius `lg` / 20px atau `md`.

### Bayangan

```css
--shadow-sm: 0 1px 3px rgba(16, 24, 40, 0.05), 0 1px 2px rgba(16, 24, 40, 0.03);
--shadow-md: 0 4px 20px -2px rgba(16, 24, 40, 0.08), 0 2px 6px -1px rgba(16, 24, 40, 0.04);
```

Komponen yang tidak melayang (card datar, list, app bar) tidak memakai bayangan berat; kedalaman diatur via tonal border `line` dan `surface`.

## Komponen

### Form & Input

- Label di atas input (Body small, warna `ink-soft`). Tanda `*` merah memakai `danger-ink`.
- Input: tinggi 48px, radius `rounded-xl` atau `rounded-2xl`, border `line-strong`, latar `surface`.
- Fokus: border `primary-ink`, ring lembut `primary/20`.
- Error: border `danger`, teks helper `danger-ink`, `role="alert"`.
- Password field: toggle tampil/sembunyi di kanan, `aria-label` diterjemahkan.

### Buttons

- Tombol aksi utama: `bg-primary text-on-primary hover:bg-primary-hover`. Radius `full` (`rounded-full`), tinggi 40px/48px.
- Tombol sekunder: border `line-strong`, latar transparan atau `subtle`, teks `ink`.
- Tombol destruktif: `bg-danger text-on-primary` atau `text-danger`.

### Modal & Dialog

- Latar dialog `surface`, border radius `rounded-[28px]`, padding nyaman.
- Scrim overlay di belakang modal dengan latar transparan gelap.
- Trap focus di dalam dialog; tombol Close/Cancel dan aksi konfirmasi di kanan bawah.

### Ikon

- Gunakan **lucide-react**, import langsung ikon yang dibutuhkan.
- Ukuran standar: 16–20px pada kontrol umum, 24px pada navigasi.

## Dua Bahasa (i18n)

- Bahasa default: Indonesia (`id`) dan Inggris (`en`).
- Toggle bahasa: kapsul pill segmented switcher (`ID` | `EN`) di Header dan Login.
- Terjemahkan label, placeholder, judul tabel, pesan konfirmasi, notifikasi toast, dan aria-label.

## Pemeriksaan

```sh
npm test
npm run build
```
