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
- Superuser follows department menu/API permissions and gains UPH access through
  its role, matching the original menu model. It does not bypass department
  restrictions. Old `admin` aliases and department-valued roles remain readable.
- Regular User/QC accounts have only Rework read/export access. Production rows,
  exports, Repair, master data, and writes remain denied. Superuser/QC follows
  the original QC department menus with UPH through its role: Dashboard, Rework,
  Repair, UPH, and release logs. Its scanning data/actions are still rework-only.
- Create/update requests require the two separate values. Department names are
  no longer accepted as `roleuser` values.

Deploy frontend and backend together. Apply Prisma migration
`20261202010000_separate_user_role_department` with `npx prisma migrate deploy`
from `backend`. It converts old department-valued roles into `user`, storing the
old effective role in `departement`; if those accounts have a conflicting old
department, the effective role takes precedence to preserve their access.
`admin` is normalized to `superuser`. No password or hash is modified.

## API and Page Permissions

| Area | Management access | Supporting read access |
| --- | --- | --- |
| Users, stored password | IT | Other non-QC users may refresh only their own profile by exact user ID; the database query also scopes to that ID. |
| Model | ENG | IT/PPC scanning forms; all superusers for UPH forms (also Superuser/QC repair forms). |
| Line | ENG | Authenticated non-QC dashboard users; existing anonymous TV reads remain public. |
| Bomlist | ENG | IT/PPC scanning forms. |
| Product categories | Read only | Authenticated users except regular User/QC. |
| UPH | Superuser, regardless of department | Same role requirement. |
| PIN | IT | PPC can call POST /pin/compare for scanning authorization, but cannot read/manage PINs. |
| Scanning and scan records | IT/PPC | QC may only list/export rework; no scanning writes or production exports. |
| Repair | Superuser/QC | Same role/department requirement. |
| Dashboard | Read only | All recognized non-QC accounts, plus Superuser/QC. Anonymous TV reads remain public. |

Department permissions apply to both `user` and `superuser`. The backend enforces
its matrix before routing authenticated requests; frontend page guards also
prevent direct navigation to another department's management pages. Authenticated
users cannot bypass the matrix by calling endpoints directly. `section` does not
affect authorization.

QC rework reads use `GET /registscan` with a mandatory rework constraint and
`GET /rdps/history` for an active rework registration. Rework history remains
available across registration owners. Anonymous TV display reads remain public;
supplying a session cookie applies normal session and department restrictions.
