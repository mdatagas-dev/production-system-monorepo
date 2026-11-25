# Rename Account Module to User

Date: 2026-11-17

## Summary
- Renamed the "Account"/"Akun" module to "User"/"Pengguna" across routes, sidebar labels, page titles, i18n keys, and tests, per request. Component/function names inside the module already used "User" naming (`DashboardUserClient`, `FormUser`, `editUserPage`); only the route folder, sidebar entry, page titles, and i18n lagged behind.
- Route moved from `/master/accound` to `/master/user` (folder `src/app/master/accound` → `src/app/master/user`).
- Page titles changed: "Account" → "User", "Tambah Account" → "Tambah User", "Edit Account" → "Edit User".
- Renamed the exported `createLogin` function in the create page to `createUserPage` for naming consistency with sibling files.
- Sidebar (`src/components/layout/Sidebar.jsx` and the legacy `src/components/sidebar.jsx`): menu item `id: "account"` → `id: "user"`, `label: "Account"` → `"User"`, `href` updated, and `Sidebar.jsx`'s icon map key `account` → `user`.
- i18n (`src/lib/i18n.mjs`): `sidebar.account` key renamed to `sidebar.user`; Indonesian value "Akun" → "Pengguna", English value "Account" → "User".
- `PageContainer.jsx`'s `TITLE_KEYS` map updated (`Account: "sidebar.account"` → `User: "sidebar.user"`) since it resolves page titles through this key for translation.
- Backend API paths (`/users*`) were left untouched — they already used "user" naming and are out of scope.

## Affected Areas
- `src/app/master/accound/**` → `src/app/master/user/**` (4 files: `page.jsx`, `dashboardClient.jsx`, `create/page.jsx`, `edit/[id]/page.jsx`).
- `src/components/layout/Sidebar.jsx`, `src/components/sidebar.jsx`, `src/components/layout/PageContainer.jsx`, `src/lib/i18n.mjs`.
- Unit tests: `test/i18n.test.mjs`, `test/datatable.test.mjs`, `test/page-container.test.mjs`.
- e2e tests: renamed `e2e/account-crud.spec.js` → `e2e/user-crud.spec.js`, `account-header-name.spec.js` → `user-header-name.spec.js`, `account-identity.spec.js` → `user-identity.spec.js`, `account-password-default.spec.js` → `user-password-default.spec.js`, `account-reset-password.spec.js` → `user-reset-password.spec.js`; updated route/text assertions in these files plus `e2e/live-crud.spec.js` and `e2e/sidebar-menu-order.spec.js`.

## Verification
- `npm test`: 100 passed, 0 failed.
- `npm run build`: exit 0; `/master/user`, `/master/user/create`, `/master/user/edit/[id]` generated correctly; existing minimatch ESLint export error remains (pre-existing, unrelated).
- `npx playwright test e2e/user-header-name.spec.js e2e/user-identity.spec.js e2e/user-reset-password.spec.js e2e/sidebar-menu-order.spec.js --workers=1`: 6 passed.
- `npx playwright test e2e/user-crud.spec.js e2e/user-password-default.spec.js --workers=1`: 5 pre-existing failures reproduced; confirmed **not** caused by this rename — these specs never set `localStorage.lang`, so the app defaults to Indonesian and the asserted literal English strings ("Account"/"User", "Create") never match the rendered Indonesian text ("Akun"/"Pengguna", "Tambah"). Verified the identical failure pattern exists on the pre-rename `account-crud.spec.js`/`account-password-default.spec.js` (e.g. expected "Account", received "Akun") by inspecting the commit at `cfd8833`. This is a pre-existing test/locale-default gap, out of scope for this rename.

## Notes
- The 5 pre-existing e2e failures above need a separate fix (either set `localStorage.lang = 'id'` explicitly and assert Indonesian strings, or set `'en'` and assert English strings) — not addressed here since it predates this task.
