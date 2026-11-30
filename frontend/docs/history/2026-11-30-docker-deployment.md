# Docker Deployment Setup

Date: 2026-11-30

## Summary
- Added production Dockerfiles for Next.js standalone output and the Express API,
  plus a separate Prisma migration image.
- Added root Compose services for the frontend, API, migrator, PostgreSQL 18.6,
  and Redis 7.4. Only the frontend publishes a host port. Database, Redis AOF,
  and uploaded images use named volumes.
- Added ignored runtime environment configuration and Docker context exclusions
  so host environment files, generated clients, and data are not baked into images.
- Kept the existing `/studio` base path and same-origin API proxy.
- Removed the global minimatch v9 override that broke ESLint's minimatch v3
  imports. The npm lockfile retains all existing package versions and allows
  dependents to install their required minimatch versions.
- Added `DOCKER.md` with restore, startup, HTTPS/serial-device, update, and backup
  instructions. Deployment remains the owner's responsibility.

## Affected Areas
- Root `compose.yaml`, `.env.docker.example`, `.gitignore`, and `DOCKER.md`.
- Backend and frontend Dockerfiles and `.dockerignore` files.
- Frontend standalone configuration, package manifest, and npm lockfile.

## Verification
- `docker compose --env-file .env.docker config --quiet` passed.
- All three Docker images built successfully. The final frontend image compiled,
  linted, generated its pages, and produced standalone output successfully.
- `npm test`: frontend 127 passed; backend 27 passed and 3 opt-in integrations skipped.
- `npm run lint` passed after the minimatch override correction.
- Host-side `npm run build` encountered a Google font loader error; the clean
  Linux Docker build of the same application passed without font source changes.
- A fresh disposable local Docker database applied all 16 Prisma migrations.
- All four long-running local containers reached healthy status; migration exited 0.
- The frontend returned HTTP 200 for `/auth/login`; `/studio/api/ready` reported
  PostgreSQL and Redis ready through the frontend proxy.
- A temporary local test account verified login, HttpOnly cookies, Redis sessions,
  protected database reads, image upload/retrieval, and logout through the proxy.
  The account and uploaded image were removed. All application table counts were
  zero afterward.
- Runtime checks confirmed non-root app users, writable uploads, working Linux
  bcrypt, and no copied local environment files.

## Notes
- No deployment or database access occurred on any remote server.
- The migrated host database was not changed. A local-only export was created
  outside the repository for the owner's later restore; it was not loaded into
  the disposable Docker test database.
- Local test containers were stopped after verification. Only the three empty
  volumes created for this test were removed; unrelated Docker resources were
  left intact.
- npm remains the container package manager and uses the committed npm lockfiles.
  No application dependency versions were upgraded.
