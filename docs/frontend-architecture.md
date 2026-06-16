# Frontend Architecture

## Decision

Use **independent deployable subdomain apps inside a shared monorepo**.

Current zones:

- `apps/checkin` -> `checkin.yourdomain.com`
- `apps/admin` -> `admin.yourdomain.com`

Shared code lives in:

- `packages/device-id`
- `packages/ui`
- `packages/graphql-types`

## Why this is the right scaling model

This is better than a single large website because:

- each subdomain can be built and deployed independently
- frontend bundle boundaries stay aligned with product boundaries
- security-sensitive admin code stays isolated from public check-in code
- future subdomains can be added as new apps without restructuring the existing ones
- a single app can later be extracted into its own repository with minimal code movement

This is also better than fully separate repositories from day one because:

- shared code stays simple while the system is still evolving quickly
- design tokens, device identity, and generated GraphQL types can be reused directly
- cross-app refactors are easier while product and backend contracts are still changing

## What "independent" means here

Each app should be able to:

- run locally on its own
- build on its own
- deploy on its own
- own its own subdomain-specific environment variables
- evolve without forcing unrelated changes into other apps

The monorepo is for coordination and code sharing, not for runtime coupling.

## What not to do

Do not merge `checkin` and `admin` into one Next.js app just to simplify routing.

That would hurt scalability because:

- deployments become coupled
- public and admin concerns share one runtime surface
- future subdomain extraction becomes harder
- app-level ownership boundaries become weaker

## When to split into separate repositories later

Promote an app out of the monorepo only when one of these becomes true:

- deployment cadence differs sharply from the rest of the system
- team ownership becomes separate
- CI/build times become materially affected
- shared package versioning becomes more stable than direct workspace sharing

Until then, keep the apps in one monorepo and deploy them independently.

## Deployment model

- `apps/checkin` deploys to the public attendance subdomain
- `apps/admin` deploys to the admin subdomain
- both apps talk to the shared backend API
- cookies and CORS must respect the documented domain model

Relevant documented environment variables:

- `NEXT_PUBLIC_API_URL`
- `CHECKIN_ORIGIN`
- `ADMIN_ORIGIN`
- `COOKIE_DOMAIN`

## Adding a new subdomain later

When a new frontend surface is needed:

1. Create a new app under `apps/<name>`.
2. Give it its own `package.json`, `next.config.ts`, `tsconfig.json`, and `.env.example`.
3. Reuse shared packages only for stable cross-app concerns.
4. Keep routing and deployment independent from the other apps.
5. Only add path-based multi-zone routing if a single hostname must serve multiple apps.

## Path-based multi-zones vs subdomains

Next.js multi-zones are useful when multiple apps must share one hostname across different paths.

That is **not** the main need here.

The system document explicitly prefers subdomains, so the correct primary structure is:

- separate Next apps
- separate deployments
- shared monorepo packages

Multi-zones remain an option later if a future marketing site or portal needs path-based composition.
