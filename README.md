# HEC Youth Frontend

Frontend monorepo for the Youth Meeting system.

## Architecture

This repo uses **independent deployable apps inside one monorepo**.

- `apps/checkin` serves the public attendance flow
- `apps/admin` serves the admin panel
- `packages/*` contains shared frontend code

The structure is intentional: each app maps to a subdomain and can later be extracted into its own repository if needed.

See [docs/frontend-architecture.md](/Users/roseik/js-projects/hec-youth-website/docs/frontend-architecture.md) for the deployment model and scaling rationale.

## Getting Started

Run one app at a time from the workspace root:

```bash
npm run dev:checkin
npm run dev:admin
```

Useful commands:

```bash
npm run build
npm run build:checkin
npm run build:admin
npm run lint
```

## Environment

Each app owns its own env contract:

- [apps/checkin/.env.example](/Users/roseik/js-projects/hec-youth-website/apps/checkin/.env.example)
- [apps/admin/.env.example](/Users/roseik/js-projects/hec-youth-website/apps/admin/.env.example)

Shared backend-facing values should stay aligned with the system document:

- `NEXT_PUBLIC_API_URL`
- `CHECKIN_ORIGIN`
- `ADMIN_ORIGIN`
- `COOKIE_DOMAIN`

## Structure

```text
apps/
  checkin/
  admin/

packages/
  device-id/
  graphql-types/
  ui/
```

## Notes

- The old root-level `app/` folder is leftover starter scaffolding and is not the target product structure.
- New subdomain surfaces should be added as new apps under `apps/`, not as routes inside an existing app.
- If a future requirement needs path-based composition on a single hostname, Next.js multi-zones can be layered on top later.
