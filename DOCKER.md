# Docker deployment

The stack runs Next.js, Express, PostgreSQL 18, and Redis. Only the frontend port
is published. PostgreSQL, Redis, and the API are available on the Compose network.
The frontend proxies `/studio/api/*` to `backend:3001` on the same browser origin,
preserving session cookies and uploaded image URLs.

## Configure and build

Docker Engine/Desktop and Docker Compose v2+ are required. From this repository:

```sh
cp .env.docker.example .env.docker
openssl rand -hex 32
```

Put the generated value in `POSTGRES_PASSWORD`. Use a URL-safe hexadecimal value
because it is also interpolated into the backend connection URL. `.env.docker`
is ignored by Git and neither application `.env` file enters its Docker image.
Database data and credentials are never baked into images.

```sh
docker compose --env-file .env.docker build
```

The build uses the committed npm lockfiles and generates Prisma Client inside
Linux. The separate `migrate` image includes the Prisma CLI; the API runtime
only contains production dependencies. Application processes run as `node`.

## Use the migrated local data

Docker creates its own database volume. It does not automatically read the host's
`gas_production_system` database. Export the **already migrated local database**,
including its updated full names and current Prisma migration history, with
`pg_dump --format=custom --no-owner --no-privileges`. Keep the resulting archive
outside Git. Do not restore the original legacy dump directly into the new schema.

Start only PostgreSQL, then restore into its fresh, empty database:

```sh
docker compose --env-file .env.docker up -d --wait postgres
docker compose --env-file .env.docker exec -T postgres sh -c \
  'pg_restore --exit-on-error --no-owner --no-privileges -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
  < /absolute/path/to/migrated-local-backup.dump
docker compose --env-file .env.docker up -d --wait
```

This restore procedure requires an empty destination. For an existing Docker
database, back it up first and decide explicitly whether to replace its data.
Do not use `--clean` or remove volumes merely to resolve a restore failure.

The stack runs `prisma migrate deploy` before starting the API. Existing migrated
history is retained; a fresh database instead receives the schema only. There is
no automatic seed or dummy-data import. Model images are separate from database
archives: copy existing `backend/uploads/` contents into the `uploads` volume if
there are uploaded files to preserve.

## Start and check

```sh
docker compose --env-file .env.docker up -d --wait
docker compose --env-file .env.docker ps -a
curl --fail http://127.0.0.1:3000/studio/api/ready
```

Open `http://127.0.0.1:3000/studio/dashboard` or
`http://127.0.0.1:3000/auth/login`. Health checks verify frontend availability and
API connectivity to PostgreSQL and Redis. The `migrate` container exiting with
code 0 is expected.

The default listener is `127.0.0.1:3000`, suitable behind a host HTTPS reverse
proxy. Forward all paths to the frontend without stripping `/studio` or `/display`.
Set `COOKIE_SECURE=true` for HTTPS. Use `APP_BIND_ADDRESS=0.0.0.0` only when direct
LAN access is intended; use `COOKIE_SECURE=false` for LAN HTTP. Web Serial devices
require HTTPS or localhost in the browser; plain HTTP over a LAN IP will not make
the scale/Andon serial integrations available.

Set `APP_PORT` if port 3000 is in use. Set `PACKING_OUTPUT_PATTERNS` to match the
actual packing output station names. Same-origin requests through the frontend
do not require a CORS allowlist. No server access is needed for local checks.

## Update and operate

Back up the database before applying new migrations. Then rebuild and redeploy:

```sh
docker compose --env-file .env.docker build
docker compose --env-file .env.docker run --rm migrate
docker compose --env-file .env.docker up -d --wait
docker compose --env-file .env.docker logs --tail=100 backend frontend
```

Keep the same Compose project name to retain its database, Redis, and upload
volumes. `docker compose down` stops the stack while retaining data. Do not run
`docker compose down -v` on a deployment whose data must be kept.

Create a database backup, with restricted filesystem permissions:

```sh
mkdir -p backups
chmod 700 backups
umask 077
docker compose --env-file .env.docker exec -T postgres sh -c \
  'pg_dump --format=custom --no-owner --no-privileges -U "$POSTGRES_USER" "$POSTGRES_DB"' \
  > "backups/gas-production-$(date +%Y%m%d-%H%M%S).dump"
```

Also back up the `uploads` volume. Redis AOF persists sessions across restarts;
Redis data is not a substitute for PostgreSQL and upload backups.
