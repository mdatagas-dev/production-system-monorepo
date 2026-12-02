# User Role and Department Contract

The user model keeps `roleuser` and `departement` as independent strings, matching
`be-production-v2-ori/prisma/schema.prisma`. Existing `fullname`, password, audit,
and soft-delete fields remain supported.

- `roleuser`: `superuser` or `user`.
- `departement`: required, trimmed text, maximum 255 characters. The form uses a
  dropdown with ENG, IT, ppc, and QC. Existing department values outside this list
  remain available when editing that account so they are not silently cleared.
  Known values match without case sensitivity and use the dropdown's casing.
  Other department names do not acquire those department-specific permissions.
- `section`: optional text (maximum 255 characters), matching the original backend.
  The create/edit form prefills it and allows clearing it; the user table shows
  it as Section (English) or Bagian (Indonesian).
- Login/session payloads keep `roleuser` separate from `depart` (the existing
  session name for `departement`). Access checks derive the effective permission
  from both fields; they must not overwrite the stored account role.
- Superuser retains full administrative access. Old `admin` aliases and old
  department-valued roles remain readable for existing sessions.
- QC accounts have read/export access only to Rework. Their only menu is Rework,
  and other application pages redirect to the rework list. Production rows,
  production exports, Repair, master data, and writes are denied to QC sessions.
  Superusers remain unrestricted, including superusers in department QC.
- Create/update requests require the two separate values. Department names are
  no longer accepted as `roleuser` values.

Deploy frontend and backend together. Apply Prisma migration
`20261202010000_separate_user_role_department` with `npx prisma migrate deploy`
from `backend`. It converts old department-valued roles into `user`, storing the
old effective role in `departement`; if those accounts have a conflicting old
department, the effective role takes precedence to preserve their access.
`admin` is normalized to `superuser`. No password or hash is modified.

## QC API Scope

Authenticated QC sessions may only read `GET /registscan` (always restricted to
`is_rework=true`) and `GET /rdps/history` for an active rework registration.
Production history and other API routes return 403. Rework history may be read
across registration owners for export. Existing anonymous TV display reads remain
public; supplying a session cookie applies normal session and QC restrictions.
The client skips master-data/profile requests for QC and starts its list without
shared cached data to avoid rendering an earlier session's production rows.
