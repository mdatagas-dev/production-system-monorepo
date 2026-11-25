# Model Photo Upload

Date: 2026-11-18

## Summary
- Replaced the model form's free-text "Image Link" input with a file input
  styled like a regular text input (same 48px height, 12px radius, `outline`
  border; the browser's file button rendered as a pill). The image preview is
  a small thumbnail to the **right of the input** inside the same grid cell, so
  the form keeps its 3-inputs-per-row layout. The chosen file is POSTed as raw
  bytes to the backend `POST /model/upload` (added in `be-production-v2`)
  before the model itself is saved; the returned relative path
  (`/uploads/models/<uuid>.<ext>`) becomes `linkimage`.
- `fetchWithAuth` now lets callers override `Content-Type` (it previously
  forced `application/json` on every request), so the file can be sent with its
  own image content type while the session cookie still authenticates it.
- Rendering (table cell + detail modal in `ModelClient`, form preview) resolves
  backend-relative paths to the API origin via `resolveImageUrl`, while old
  external `linkimage` URLs from existing data keep working untouched.
- On edit, an empty file input omits `linkimage` from the PUT body entirely, so
  the backend keeps the current photo.

## Affected Areas
- `src/lib/uploadImage.js` (new) — posts the File to `${apiBaseUrl}/model/upload`
  with `credentials: "include"`, returns `result.url`, throws on `error`.
- `src/lib/resolveImageUrl.js` (new) — prepends the API origin to
  `/...`-relative paths; passes through `//host` and external URLs.
- `src/lib/fetchWithAuth.js` — default `Content-Type` becomes
  `option.headers?.["Content-Type"] || "application/json"`.
- `src/components/form/formModel.jsx` — `Image Link` text field replaced with
  a file input styled via the shared `CONTROL_BASE` / `CONTROL_SIZE` /
  `controlBorder` tokens (pill-styled `file:` button), wrapped in `Field` as a
  single grid cell with the preview thumbnail (`h-12 w-16`) beside it, keeping
  the 3-input row rhythm. `name="image"` + `accept="image/..."` unchanged, so
  `new FormData(e.target)` still carries the file.
- `src/app/master/models/create/page.jsx`, `src/app/master/models/edit/[id]/page.jsx`
  — split `image` out of the FormData, upload first when a file is present,
  then submit JSON; edit omits `linkimage` when no new file was chosen.
- `src/app/master/models/ModelClient.jsx` — table image cell and detail-modal
  preview run through `resolveImageUrl`.

## Verification
- `npm test`: 112/112 pass (includes new `test/upload-image.test.mjs` and
  `test/resolve-image-url.test.mjs`).
- `npm run build`: compiled successfully, 32/32 static pages.
- `npm run lint` not run (pre-existing `minimatch` export failure, unrelated).
- e2e not executed (per request); specs do not fill the photo field.

## Notes
- Backend counterpart: `be-production-v2` — `POST /model/upload` +
  `GET /uploads/*` static (see its `docs/history/2026-11-18-model-image-upload.md`).
- Existing rows with external URLs still render; only new saves store
  `/uploads/...` paths.
