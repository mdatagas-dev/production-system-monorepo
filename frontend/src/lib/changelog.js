export const CURRENT_APP_VERSION = "v2.2.0";

/** Valid categories: "feature" | "improvement" | "system" | "security" */
export const CHANGELOG = [
  {
    "version": "v2.2.0",
    "date": "2026-11-24",
    "summaryId": "Koneksi ulang otomatis timbangan dan persyaratan akses produksi lewat IP lokal.",
    "summaryEn": "Automatic scale reconnection and requirements for production access through a local IP address.",
    "items": [
      {
        "category": "feature",
        "textId": "Timbangan USB yang sudah dipilih dapat tersambung kembali otomatis setelah refresh halaman di Chrome, selama izin perangkat dan pilihan timbangan masih tersimpan. Setelah pembaruan, pilih port timbangan sekali untuk menyimpan pilihan.",
        "textEn": "A previously selected USB scale can reconnect automatically after a page refresh in Chrome while device permission and the scale selection remain saved. After updating, select the scale port once to save the choice."
      },
      {
        "category": "improvement",
        "textId": "Berat lama dibersihkan saat koneksi terputus dan pembacaan baru diperlukan setelah tersambung kembali. Cabut-pasang USB memicu pemulihan koneksi; tombol Putuskan menghentikan koneksi otomatis sampai timbangan dihubungkan lagi.",
        "textEn": "Old weight readings are cleared on disconnect, and a fresh reading is required after reconnecting. Unplugging and reconnecting USB triggers connection recovery; Disconnect stops automatic connections until the scale is connected again."
      },
      {
        "category": "system",
        "textId": "Driver adaptor dipasang pada komputer operator yang terhubung ke timbangan. Gunakan Chrome untuk koneksi ulang otomatis setelah refresh; Zen/Firefox memerlukan pemilihan port ulang karena izin perangkat tidak dipertahankan setelah halaman dimuat ulang.",
        "textEn": "Install the adapter driver on the operator computer connected to the scale. Use Chrome for automatic reconnection after refresh; Zen/Firefox requires selecting the port again because device permission does not persist across page reloads."
      },
      {
        "category": "system",
        "textId": "Fitur timbangan pada akses produksi melalui IP lokal memerlukan HTTPS dengan sertifikat yang mencakup IP server dan dipercaya komputer operator. HTTP pada localhost mendapat pengecualian untuk pengembangan; HTTP melalui IP LAN tidak mendukung akses timbangan pada pengaturan normal browser.",
        "textEn": "Production scale access through a local IP address requires HTTPS with a certificate covering the server IP and trusted by operator computers. HTTP on localhost has a development exception; HTTP through a LAN IP does not support scale access under normal browser settings."
      }
    ],
    "isLatest": true
  },
  {
    "version": "v2.1.0",
    "date": "2026-11-17",
    "summaryId": "Status masa berlaku PIN dan pembatasan input maksimal 5 angka.",
    "summaryEn": "PIN validity status and a five-digit input limit.",
    "items": [
      {
        "category": "feature",
        "textId": "Tabel PIN menampilkan status Berlaku, Kedaluwarsa, atau Belum berlaku berdasarkan tanggal WIB, dengan pembaruan otomatis saat pergantian hari. Input PIN dibatasi maksimal 5 angka dan divalidasi kembali oleh server.",
        "textEn": "The PIN table shows Valid, Expired, or Not yet valid based on the WIB date, updating automatically at midnight. PIN input is limited to five digits and validated again by the server."
      }
    ]
  },
  {
    "version": "v2.0.1",
    "date": "2026-11-17",
    "summaryId": "Perbaikan sinkronisasi nama lengkap pada header setelah perubahan profil.",
    "summaryEn": "Fix full-name synchronization in the header after profile changes.",
    "items": [
      {
        "category": "improvement",
        "textId": "Nama lengkap pada header diperbarui dari profil tersimpan tanpa harus login ulang.",
        "textEn": "The header refreshes the full name from the saved profile without requiring another login."
      }
    ]
  },
  {
    "version": "v2.0.0",
    "date": "2026-11-17",
    "summaryId": "Perubahan kontrak akun: peran baru dan nama lengkap wajib, serta pengelolaan kata sandi.",
    "summaryEn": "Account contract changes: new roles, required full names, and password management.",
    "items": [
      {
        "category": "system",
        "textId": "Perubahan tidak kompatibel: integrasi akun perlu mengirim nama lengkap dan memakai role baru. Migrasi database nama lengkap diperlukan.",
        "textEn": "Breaking change: account integrations must send a full name and use the new roles. The full-name database migration is required."
      },
      {
        "category": "security",
        "textId": "Akses menu menggunakan peran Admin, ENG, IT, ppc, dan QC. Admin dapat mengakses seluruh menu; akun lama tetap didukung melalui pemetaan peran.",
        "textEn": "Menu access uses Admin, ENG, IT, ppc, and QC roles. Admin can access every menu; legacy accounts remain supported through role mapping."
      },
      {
        "category": "improvement",
        "textId": "Nama lengkap menggantikan email pada pengelolaan akun dan identitas pengguna. Username tetap ditampilkan pada tabel akun dan digunakan untuk login; kolom Departemen dan Seksi dihapus dari formulir.",
        "textEn": "Full name replaces email in account management and user identity. Username remains visible in the account table and is used for login; Department and Section fields are removed from forms."
      },
      {
        "category": "feature",
        "textId": "Akun baru menggunakan kata sandi awal yang ditampilkan pada pemberitahuan formulir. Admin dan IT dapat mengatur ulang kata sandi melalui tombol pada tabel akun, disertai konfirmasi dan pemberitahuan hasil.",
        "textEn": "New accounts use a default password shown in the form notice. Admin and IT can reset passwords using an account-table action with confirmation and result notifications."
      },
      {
        "category": "improvement",
        "textId": "Formulir ubah akun tidak lagi menampilkan input kata sandi; pengaturan ulang tersedia melalui aksi terpisah.",
        "textEn": "The edit-account form no longer includes a password input; reset is available through a separate action."
      }
    ]
  },
  {
    "version": "v1.3.0",
    "date": "2026-11-17",
    "summaryId": "Modul Repair, pembaruan monitoring produksi, navigasi dan penanganan sesi.",
    "summaryEn": "Repair module, production monitoring updates, navigation, and session handling.",
    "items": [
      {
        "category": "feature",
        "textId": "Modul Repair untuk mencatat kerusakan berdasarkan model, melihat detail perbaikan, serta memfilter data berdasarkan batch dan kode kerusakan.",
        "textEn": "Repair module for recording defects by model, viewing repair details, and filtering records by batch and defect code."
      },
      {
        "category": "improvement",
        "textId": "Pembaruan layar monitoring produksi dengan pemilihan line, indikator koneksi, ringkasan target dan hasil produksi, riwayat model, tabel per jam, serta ekspor CSV.",
        "textEn": "Updated production monitoring with line selection, connection indicators, production targets and output summaries, model history, hourly tables, and CSV export."
      },
      {
        "category": "improvement",
        "textId": "Navigasi dikelompokkan menjadi Master, Kelola, dan Sistem. Tabel mendukung gulir horizontal dan pembungkusan teks panjang agar data tetap terbaca.",
        "textEn": "Navigation is grouped into Master, Manage, and System. Tables support horizontal scrolling and wrapping long text to keep data readable."
      },
      {
        "category": "security",
        "textId": "Sesi yang kedaluwarsa membersihkan identitas lokal dan mengarahkan pengguna kembali ke halaman login.",
        "textEn": "Expired sessions clear the cached user identity and redirect users to login."
      }
    ]
  },
  {
    "version": "v1.2.0",
    "date": "2026-11-13",
    "summaryId": "Modul Log Sistem & Rilis baru dan sinkronisasi token palet warna Material Design 3",
    "summaryEn": "New System & Release Logs module and Material Design 3 color palette token synchronization",
    "items": [
      {
        "category": "feature",
        "textId": "Modul Log Sistem & Rilis (Changelog) untuk melacak riwayat versi, fitur baru, dan pembaruan arsitektur aplikasi.",
        "textEn": "New System & Release Logs (Changelog) module to track version history, new features, and application architecture updates."
      },
      {
        "category": "improvement",
        "textId": "Penyelarasan palet warna token MD3 (primary, surface, line, ink) pada mode terang dan mode gelap.",
        "textEn": "MD3 design token palette synchronization (primary, surface, line, ink) across light and dark modes."
      },
      {
        "category": "system",
        "textId": "Automated regression testing untuk integritas token warna dan kepatuhan rasio kontras aksesibilitas WCAG AA.",
        "textEn": "Automated regression testing for color token integrity and WCAG AA accessibility contrast compliance."
      }
    ]
  },
  {
    "version": "v1.1.0",
    "date": "2026-11-12",
    "summaryId": "Dukungan dwibahasa (ID/EN) dan implementasi Mode Gelap (Dark Mode) Material Design 3",
    "summaryEn": "Bilingual multi-language support (ID/EN) and Material Design 3 Dark Mode implementation",
    "items": [
      {
        "category": "feature",
        "textId": "Dukungan multi-bahasa bilingual (Indonesia/Inggris) dengan Context API dan persistensi localStorage.",
        "textEn": "Bilingual multi-language support (Indonesian/English) with Context API and localStorage persistence."
      },
      {
        "category": "feature",
        "textId": "Fitur Mode Gelap (Dark Mode) dengan toggle tema dan sinkronisasi otomatis preferensi sistem.",
        "textEn": "Dark Mode feature with theme switcher toggle and automatic system preference synchronization."
      },
      {
        "category": "improvement",
        "textId": "Komponen kontrol tersegmentasi (pill) untuk toggle bahasa dan switch aksesibel MD3.",
        "textEn": "Segmented pill control for language switching and accessible MD3 switches."
      },
      {
        "category": "system",
        "textId": "Suite pengujian E2E Playwright dan verifikasi otomatis konsistensi kamus translasi.",
        "textEn": "Playwright E2E test suite and automated translation dictionary consistency verification."
      }
    ]
  },
  {
    "version": "v1.0.0",
    "date": "2026-11-10",
    "summaryId": "Rilis versi awal pembaruan antarmuka fe-production-v2 berbasis Material Design 3",
    "summaryEn": "Initial release of fe-production-v2 UI overhaul based on Material Design 3",
    "items": [
      {
        "category": "feature",
        "textId": "Standardisasi layout kontainer halaman PageContainer dan kartu formulir FormCard responsif.",
        "textEn": "Standardized PageContainer layout container and responsive FormCard form cards."
      },
      {
        "category": "improvement",
        "textId": "Komponen DataTable modern dengan filter kolom interaktif, pencarian data, dan pagination dinamis.",
        "textEn": "Modern DataTable component with interactive column filters, search, and dynamic pagination."
      },
      {
        "category": "system",
        "textId": "Integrasi session Web Serial API untuk timbangan digital dan status lampu Andon scanner.",
        "textEn": "Web Serial API session integration for digital scales and scanner Andon light status."
      }
    ]
  }
];
