# Add Bilingual Support (ID / EN)

Date: 2026-11-12

## Summary
- Added zero-dependency bilingual support for Bahasa Indonesia (`id`, default) and English (`en`).
- Created i18n translation dictionary in `src/lib/i18n.mjs` and React Context in `src/context/LanguageContext.jsx`.
- Added `useLanguage` hook in `src/hooks/useLanguage.js` with `localStorage` persistence and safe fallbacks.
- Integrated language toggle button in `src/components/layout/Header.jsx` and `src/app/auth/login/page.jsx`.
- Integrated translation across layout components (`Header`, `Sidebar`), data tables (`DataTable`), action buttons (`btnSave`, `btnBack`, `btnCreate`, `btnDelete`, `btnEdit`, `btnDetail`), modals (`ModalConfirm`, `ModalPin`), and toast notifications (`Toast`).
- Localized all client pages including `DashboardPage`, `ModelTVClient`, `BomlistClient`, `RegistScanClient`, `DetailRegistScanPage`, `dashboardUserClient`, `HistoryScanClient`, `PageLine`, `PageUph`, `pinCreatePage`, `DatascanPage`, and `ScanProdPage`.
- Added explicit bilingual mappings for specified business terms: carton (`Karton` / `Carton`), accessories (`Aksesoris` / `Accessories`), last scan (`Scan Terakhir` / `Last Scan`), progress scan (`Progres Scan` / `Scan Progress`), plan (`Rencana` / `Plan`), action (`Aksi` / `Action`), export (`Ekspor` / `Export`), department (`Departemen` / `Department`), section (`Seksi` / `Section`), role (`Peran` / `Role`), user role (`Peran Pengguna` / `User Role`), password (`Kata Sandi` / `Password`), and date (`Tanggal` / `Date`) across tables, forms, and detail views.
- Added bilingual page title and sidebar menu translations: `Dashboard` (`Dasbor` / `Dashboard`), `Record Scan` (`Rekam Scan` / `Record Scan`), `Scanning` (`Pemindaian` / `Scanning`), `Account` (`Akun` / `Account`), `Auth Production` (`Autentikasi Produksi` / `Auth Production`), and `Data Scan` (`Data Pindai` / `Data Scan`) with automatic resolution in `PageContainer.jsx` and `Sidebar.jsx`.
- Preserved manufacturing and technical industry standards as-is (BOM, Bomlist, UPH, SN, Line, Model, PIN).
- Preserved exact code signatures and literal strings required by regression test suites in `test/page-container.test.mjs` and `test/datatable.test.mjs`.
- Added comprehensive unit tests in `test/i18n.test.mjs`.

## Affected Areas
- `src/lib/i18n.mjs` — Translation dictionaries for `id` and `en` with `getTranslation` resolver.
- `src/context/LanguageContext.jsx` — `LanguageProvider` and `useLanguage` context.
- `src/hooks/useLanguage.js` — Exported `useLanguage` hook following repo conventions.
- `src/app/auth/clientlayout/page.jsx` — Wrapped root layout with `LanguageProvider`.
- `src/components/layout/Header.jsx` — Added language toggle button in app bar.
- `src/components/layout/Sidebar.jsx` — Translated sidebar item labels and aria labels.
- `src/app/auth/login/page.jsx` — Added language toggle and translation strings.
- `src/components/DataTable.jsx` — Localized search placeholder, pagination, row selection, and clear filter tooltips.
- `src/components/btn/` — Action buttons dynamically use localized labels when default children prop is omitted.
- `src/components/modal/modal.jsx` & `src/components/modal/pin.jsx` — Localized dialog headings, body text, and actions.
- `src/components/alert/toast.jsx` — Localized titles based on active language.
- `src/app/dashboard/page.jsx` — Localized KPI summary cards and hourly production matrix table headers.
- `src/app/modeltv/ModelTVClient.jsx` & `src/app/bomlist/BomlistClient.jsx` — Localized table columns and action labels.
- `src/app/registscan/RegistScanClient.jsx` & `src/app/registscan/[id]/page.jsx` — Localized columns, detail fields, progress indicators, and action buttons.
- `src/app/auth/dashboard/dashboardClient.jsx` — Localized user management table and confirmation dialog.
- `src/app/scanprod/history/HistoryClient.jsx` & `src/app/scanprod/page.jsx` — Localized table actions, scan progress indicators, and Andon connection labels.
- `src/app/line/page.jsx`, `src/app/uph/page.jsx`, `src/app/pin/create/page.jsx`, `src/app/dashboard/datascan/page.jsx` — Localized master data views, columns, and modal dialogs. Converted Line creation and deletion to modal dialogs matching UPH/PIN pattern. Replaced checkbox with DaisyUI toggle switch in Line display column with in-place optimistic state updates to preserve row position.
- `src/components/form/formLine.jsx` — Converted to modal form with save and cancel actions.
- `src/app/globals.css` — Configured `--radius-box: 28px` and `.modal-box` border-radius following MD3 `xl` shape token.
- `src/components/common/Switch.jsx` — Material Design 3 token-compliant accessible switch component (`role="switch"`, `aria-checked`, `bg-primary`, `bg-surface-container-highest`) replacing DaisyUI 5's collapsed toggle element.
- `src/components/common/LanguageToggle.jsx` — Pill-shaped segmented language switch toggle (ID / EN) matching MD3 design tokens (`bg-primary text-on-primary`, `bg-surface-container-low`, `border-outline-variant`).
- `src/components/layout/Header.jsx` & `src/app/auth/login/page.jsx` — Integrated new segmented `LanguageToggle`.
- `test/i18n.test.mjs` — Unit tests for i18n resolution, fallbacks, and dictionary consistency.
- `test/datatable.test.mjs` — Added `useLanguage` mock in node vm test harness.

## Verification
- `npm test` — 91 tests passed across 13 test files (0 failures).
- `npm run build` — Clean production build succeeded across all 30 static and dynamic routes.
