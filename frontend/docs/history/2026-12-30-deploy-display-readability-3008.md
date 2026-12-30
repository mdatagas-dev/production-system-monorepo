# Deploy Larger Display Detail to Port 3008

Date: 2026-12-30

## Summary
- Deployed the approved larger `/display` detail typography to `https://192.128.69.69:3008/display`.
- Built from the existing server frontend source to preserve its scanner and table changes. Replaced only `src/app/display/page.jsx` and added its required `src/lib/displayState.mjs`; synchronized those same two files into the server checkout after verification.
- Recreated only the frontend container. Preserved the backend, database, Redis, uploads, runtime environment, and reverse proxy.
- At the user's request, removed the entire dedicated port 3011 installation: `/home/sysadmin/var/www/gas-production-display`, both release directories, copied source, source/image archives, Compose files, dedicated environment file, and dedicated frontend/backend image tags. Its containers and network were already absent. Removed the unused `base-3011-20261230` image tag while retaining the shared backend rollback tag on the same image, and removed the old dedicated frontend images locally.
- Retained the shared `/display` implementation used by port 3008 and historical documentation; no dedicated 3011 runtime source remains.

## Artifacts and Rollback
- Release directory: `/home/sysadmin/var/www/gas-production-releases/20261230-display-readability-3008`.
- Deployment image: `localhost/gas-production-frontend:readability-20261230`, also tagged as `docker.io/library/gas-production-frontend:latest`.
- Rollback image: `localhost/gas-production-frontend:rollback-before-readability-20261230`.
- Previous display source: `display.page.before.jsx` in the release directory. The newly added state module was absent before deployment.
- To restore the earlier frontend, retag the rollback image as `docker.io/library/gas-production-frontend:latest` and run `podman compose --env-file .env.docker -f compose.yaml up -d --no-build --no-deps frontend` from `/home/sysadmin/var/www/production-system-monorepo`. Restore the saved display page and remove the newly added state module from that checkout when rolling back its source.

## Verification
- Docker build: `docker build --platform linux/amd64 --build-arg NEXT_PUBLIC_API_BASE_URL_PRODUCTION=http://backend:3001 -t gas-production-frontend:20261230-display-only-3008 /tmp/gas-display-deploy-20261230/frontend` passed, including lint and static generation.
- Compared the staged source against the server source archive: the existing display page was the only changed file; the display state module was the only added application file.
- `npx playwright test --config=/tmp/display-container-playwright.config.mjs display.spec.js --workers=1`: all 8 tests passed against the final Linux container with mocked API responses.
- Transferred image archive SHA-256 matched locally and remotely: `d75a4f1c09b8675ad3a95f9849121908539154361576e69ac2a8738bbeb7009a`.
- The initial imported image did not retain its Docker health check in Podman. Built a Docker-format wrapper with the original health check and recreated only the frontend again. Final frontend status: healthy.
- HTTPS `/studio/api/ready` returned ready with PostgreSQL and Redis OK.
- Read-only Playwright verification of the actual deployed line picker and detail passed: desktop summary font 76.5px at 1920×1080, no horizontal document overflow at 390×844, and no browser page errors. Captured desktop/mobile screenshots locally.
- Compared IDs, image names, and start times: all 12 other containers, including two stopped migration containers, unchanged.
- Port 3011 has no listener; dedicated source directory, container/image names, and startup configuration are absent.
- Server verification evidence saved in `verification.json`; previous container identities retained in `before-containers.json`.
- `git diff --check`: passed.

## Notes
- No database migration, commit, or push. The deployment replaces the previous local-only status recorded in `2026-12-30-display-detail-readability.md`.
