# Backend AC — To-do plan

Ordered by risk and dependency. Items marked **[FLOW]** can change user-visible behavior or data semantics; stop and confirm before implementing them.

## 0. Baseline

- [x] Record current API behavior and frontend assumptions in `docs/phase-0-baseline.md`.
- [x] Add a minimal native test harness for login and protected route groups, including scan/export paths.
- [x] Load `.env` before importing Redis/routes; verify Redis and PostgreSQL connectivity.

## 1. Security containment

- [x] Stop writing plaintext passwords in `src/routes/users.js`.
- [x] Remove `hash` and `password` from every user response.
- [x] Reset the approved development database and remove the legacy `users.password` column. **[FLOW]**
- [x] Keep the existing permission model: authenticated users retain current shared master-data access; `superuser` only changes registration-list visibility. **[FLOW]**
- [ ] Add role middleware for user/master-data/PIN administration (deferred by current permission decision). **[FLOW]**
- [ ] Enforce ownership from `req.user.id`; ignore client `iduser` and body `userid` (deferred by current permission decision). **[FLOW]**
- [ ] Add ownership checks to registration, scan, history, edit, delete, and export endpoints (deferred by current permission decision). **[FLOW]**
- [x] Configure CORS from `CORS_ORIGINS` environment allowlist (`http://localhost:3000` locally). **[FLOW]**
- [ ] Verify browser login/session cookies with the chosen frontend API base URL. **[FLOW]**
- [ ] Decide whether same-site deployments require CSRF protection. **[FLOW]**

## 2. Correctness fixes

- [x] Fix `registscan` delete Prisma `where` shape.
- [x] Fix `export-odf-po-detail` SQL semicolon/`GROUP BY` failure.
- [x] Remove the nonexistent `model.inch` filter.
- [ ] Move all request validation before `.trim()`, `.slice()`, and database calls.
- [x] Handle missing daily PIN as a normal mismatch, not a server error.
- [x] Put BOM count inside error handling; scan-history handling remains.
- [ ] Validate pagination (`page >= 1`, bounded positive `limit`).
- [ ] Fix `rgscan` SQL parameter ordering and count-query parameters.
- [ ] Fix total-count filtering mismatch in `/rdps/total-po-scan`.
- [ ] Remove the undeclared global `subline`.
- [ ] Normalize SN/model/line input consistently. **[FLOW]**
- [x] Make dashboard date/hour calculations consistently Asia/Jakarta. **[FLOW]**
- [ ] Replace manual dynamic SQL with parameterized queries.

## 3. Data integrity and scan semantics

- [ ] Audit existing duplicate usernames, models, lines, PIN dates, and scan serials.
- [ ] Add unique constraints after duplicate cleanup.
- [ ] Add a real `recordscan.id_regist` foreign key or document an intentional alternative.
- [ ] Add atomic duplicate protection for concurrent scans. **[FLOW]**
- [ ] Decide whether deleting a registration should delete, retain, or reject when scans exist. **[FLOW]**
- [ ] Validate plans, required fields, serial formats, and allowed shifts/roles. **[FLOW]**

## 4. API and operational hardening

- [ ] Add a global JSON error handler with consistent status/error shape.
- [ ] Return correct 4xx statuses for validation, missing records, duplicates, and conflicts.
- [ ] Bound export size or add streaming/pagination. **[FLOW]**
- [ ] Add request/body and non-login rate limits.
- [ ] Add `/health` or `/ready` checks for Redis and PostgreSQL.
- [ ] Add graceful shutdown for HTTP, Redis, and Prisma.
- [ ] Remove sensitive/raw error details from responses and logs.
- [ ] Correct stale documentation (`auth.js` says JWT; actual auth uses cookies).
- [ ] Decide whether `/uph` needs CRUD endpoints or should remain unused. **[FLOW]**

## 5. Verification

- [ ] Run syntax checks and Prisma validation.
- [ ] Add regression tests for every fixed defect.
- [ ] Add concurrent scan test proving duplicate protection.
- [ ] Test role/ownership matrix against every protected endpoint.
- [ ] Test cookie login/logout, CORS, CSRF decision, pagination, exports, and timezone boundaries.
- [ ] Add `npm test` and lint/typecheck commands.

## Approval checkpoints

Before implementation, pause and explain the exact impact of:

1. Password response/storage removal.
2. Role and ownership restrictions.
3. SN normalization and duplicate enforcement.
4. Registration deletion behavior.
5. CORS/CSRF changes.
6. Export limits or streaming.
7. Any new `/uph` flow.
