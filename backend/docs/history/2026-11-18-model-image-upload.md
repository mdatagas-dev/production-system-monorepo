# Model Image Upload

Date: 2026-11-18

## Summary
- Added `POST /model/upload` so the frontend can upload a model photo as a raw file instead of pasting an external image URL. The handler validates the content type and the file's magic bytes, stores the file under `uploads/models/<uuid>.<ext>` (max 5MB), and returns a relative URL (`{ "url": "/uploads/models/..." }`) for the frontend to save into `linkimage`.
- Files are served publicly via `express.static` mounted at `GET /uploads/*`, registered before the JSON 404 catch-all. `linkimage` stays a relative path in the database so no absolute/host-specific URL is stored.

## Affected Areas
- `src/routes/model.js` — new `POST /upload` route using `express.raw` (no new dependency); allowlist `image/jpeg|png|gif|webp` with per-type extension mapping and magic-byte checks (JPEG `FF D8 FF`, PNG signature, `GIF8`, `RIFF....WEBP`).
- `src/index.js` — `app.use("/uploads", express.static(...))` before the 404 handler.
- `.gitignore` — added `/uploads`.
- `API.md` — documented `POST /model/upload` (request shape, responses, static serving, and the edit-without-`linkimage` keeps-photo behavior).
- `test/model-upload.test.js` — three tests following the existing in-process express pattern: successful upload writes the file and returns a relative URL, non-image payload behind an image content type is rejected, unsupported content type is rejected.

## Verification
- `npm run check`: exit 0 (route syntax + `prisma validate`).
- `npm test`: 23 passed, 0 failed, 2 skipped (baseline was 20 passed + 2 skipped; the 3 new tests all pass). Test artifacts are unlinked by the tests themselves.

## Notes
- No new dependency (`express.raw` is built into Express), no schema change, no migration.
- Upload requires a session cookie (mounted behind the existing `/model` auth middleware); reading the stored file does not.
- The frontend counterpart lives in `fe-production-v2` (file input in `formModel`, `uploadImage`/`resolveImageUrl` helpers).
