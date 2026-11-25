# User Form Uses Modal Instead Of Page Navigation

Date: 2026-11-17

## Summary
- Create and Edit forms on the User list page (`/master/users`) now open in a modal dialog instead of navigating to `/master/users/create` and `/master/users/edit/[id]`, per request ("gunakan modal aja jangan pindah page").
- `src/components/form/formUser.jsx` was reworked to match the existing modal-form pattern used by UPH (`formUph.jsx`) and PIN (`formPin.jsx`): dropped the `FormCard` wrapper (card-in-modal nesting), switched to a plain `<form>` with `onCancel`/`onSubmit` props and a `Batal`/`Simpan` button pair side by side, matching the project's other dialog forms.
- `src/app/master/users/dashboardClient.jsx` gained `createDialogRef`/`editDialogRef`, an `editTarget` state, and inline `handleCreate`/`handleEdit` submit handlers (moved from the deleted page files). `BtnCreate`/`BtnEdit` now use `onClick` to open their respective dialogs instead of `url` navigation.
- `src/components/btn/btnEdit.jsx` gained an `onClick` prop (mirroring `BtnCreate`'s existing `onClick` support) so it can open a modal instead of only linking to a URL.
- Removed `src/app/master/users/create/page.jsx` and `src/app/master/users/edit/[id]/page.jsx` — no longer needed since both flows are modal-only now.
- Removed the hardcoded `id` props on `formUser.jsx`'s `Input`/`Select` fields: both the create and edit dialogs mount simultaneously in the DOM (only the edit dialog is conditional on `editTarget`), so fixed ids produced duplicate DOM ids; `Input`/`Select` already auto-generate a unique id via `useId()` when none is passed.

## Affected Areas
- `src/components/form/formUser.jsx`, `src/app/master/users/dashboardClient.jsx`, `src/components/btn/btnEdit.jsx`.
- Removed: `src/app/master/users/create/page.jsx`, `src/app/master/users/edit/[id]/page.jsx`.
- `test/page-container.test.mjs` — removed assertions referencing the deleted create/edit page files and the `FormCard` expectation for `formUser.jsx`; added assertions for the new dialog refs and inline alert messages.
- `e2e/user-crud.spec.js`, `e2e/user-password-default.spec.js`, `e2e/live-crud.spec.js` — rewritten to interact with the modal (open via the list page's Add/Edit buttons, assert the URL never leaves `/master/users`) instead of navigating to the old create/edit routes. Also fixed pre-existing bugs found while updating these tests: mock form fields (`departement`, `section`) that didn't match the real form (`username`, `roleuser`, `fullname`); the English translation for `common.create` is "Add" not "Create", and the default locale is Indonesian ("Tambah") when a spec doesn't set `localStorage.lang`.

## Verification
- `npm test`: 100 passed, 0 failed.
- `npm run build`: exit 0; `/master/users/create` and `/master/users/edit/[id]` no longer appear in the route list, confirming they were removed; existing minimatch ESLint export error remains (pre-existing, unrelated).
- `npx playwright test e2e/user-crud.spec.js e2e/user-password-default.spec.js e2e/user-header-name.spec.js e2e/user-identity.spec.js e2e/user-reset-password.spec.js e2e/sidebar-menu-order.spec.js --workers=1`: 12 passed, 0 failed — confirms create, edit, and delete all complete without the URL ever leaving `/master/users`.
- `e2e/live-crud.spec.js` (requires a live local backend, not run in this environment) was updated for consistency with the new modal flow and passes a syntax check (`node --check`), but was not executed end-to-end here.

## Notes
- While fixing the e2e tests, found and corrected an unrelated pre-existing locale default issue affecting other user-management specs (tests asserting literal English button text like "Create" without setting `localStorage.lang`, when the app defaults to Indonesian); this is the same gap flagged in the earlier Account→User rename and route-pluralization history entries. It is now fixed for the specs touched in this change, but the project's broader locale-default test gap (other modules' specs) remains unaddressed and out of scope here.
