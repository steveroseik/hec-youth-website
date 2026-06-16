# Frontend Task List

Derived from [church-system-documentation.md](/Users/roseik/js-projects/hec-youth-website/church-system-documentation.md), mainly Part 4 and Appendix B.

## Goal

Build the frontend side of the Youth Meeting system:

- `checkin.yourdomain.com` for public attendance and sign-up flows
- `admin.yourdomain.com` for staff operations
- shared frontend packages for UI, device identity, and GraphQL types
- Arabic-first bilingual UX with correct RTL behavior

## Progress Log

- [x] Workspace root converted to `npm` workspaces with `apps/*` and `packages/*`.
- [x] `checkin` and `admin` Next.js app shells created with locale-aware route structure.
- [x] Shared packages scaffolded for `device-id`, `ui`, and `graphql-types`.
- [x] Device identity package bootstrapped from the system design.
- [x] Check-in shell started with initial client state handling and screen scaffolds.
- [x] Frontend deployment model documented as independent subdomain apps in a shared monorepo.
- [x] Per-app environment contracts added for independent deployment.
- [x] Shared `ui` package now provides reusable surface, button, and locale-switch components.
- [x] Check-in idle screen now includes keypad-driven phone entry state.
- [x] Public GraphQL client scaffolding added for `checkin` and `admin`.
- [x] Check-in flow now boots and performs phone lookup against the documented public GraphQL operation shape.

## Current Reality

- The repo now follows the documented two-app monorepo direction for `checkin` and `admin`.
- The chosen scaling model is independent deployable apps per subdomain, with shared workspace packages.
- The next work should focus on product features, not more structural experimentation.

## Critical Notes

- Treat the system document as the source of truth for product behavior.
- Treat the current repo structure as incomplete scaffolding, not the target architecture.
- Because the installed framework is `Next 16`, all implementation work must verify current Next docs before writing app code.

## Phase 0 — Repo Restructure

- [x] Convert the repo from a single app layout into a workspace/monorepo layout.
- [x] Create `apps/checkin` for the public attendance app.
- [x] Create `apps/admin` for the admin panel.
- [x] Create `packages/ui` for shared design tokens and base components.
- [x] Create `packages/device-id` for reusable client device identity logic.
- [x] Create `packages/graphql-types` for generated shared API types.
- [x] Decide and document workspace tooling (`npm` workspaces, shared TS config, shared ESLint setup).
- [x] Define shared environment variable contracts for API URL, locales, cookie domain, and subdomains.

## Phase 1 — Shared Frontend Foundation

- [x] Set up bilingual routing and locale handling scaffolds for both apps.
- [x] Make Arabic the default locale and ensure English remains first-class.
- [ ] Add shared RTL-safe global styling using logical CSS properties.
- [x] Establish a shared visual system in `packages/ui`.
- [ ] Add shared typography decisions, including Arabic-capable font support.
- [x] Set up shared GraphQL client patterns for public and authenticated surfaces.
- [ ] Add a predictable error/loading pattern for async screens.

## Phase 2 — Check-In App MVP

- [x] Build locale-aware public routes for `/s/[token]` and `/join/[signupToken]`.
- [x] Implement the device ID package with layered persistence across `localStorage`, cookie, and IndexedDB.
- [ ] Wire the public Apollo client for GraphQL mutations without session credentials.
- [ ] Implement `useCheckinFlow` as the central check-in state machine.
- [ ] Build the required check-in screens: `Loading`, `SessionClosed`, `Idle`, `Confirm`, `NewVisitor`, `WrongDevice`, `Relink`, `RemoteBlocked`, `SignupOnly`, and `Success`.
- [x] Build the phone keypad UI with large tap targets and keyboard support.
- [ ] Support returning-member one-tap confirmation.
- [ ] Support new visitor registration and skip flow.
- [ ] Support wrong-device and relink safety flows.
- [ ] Support sign-up-only flow from signup tokens.
- [ ] Capture GPS non-blockingly and pass it to the backend when available.
- [ ] Handle remote-blocked attendance by routing users into sign-up instead of check-in.
- [ ] Add loading, mutation error, and recovery states across the flow.
- [ ] Optimize the public flow for low-friction mobile use.

## Phase 3 — Admin App MVP

- [x] Build locale-aware admin routes for login, dashboard, members, sessions, classes, and devices.
- [ ] Implement the authenticated Apollo client with cookie credentials.
- [ ] Create the admin login page and session bootstrap flow.
- [ ] Build the dashboard shell with navigation, top bar, and locale controls.
- [ ] Build session management screens for session list/detail, open/close actions, sign-up toggles, and QR display for check-in and sign-up tokens.
- [ ] Build the live session dashboard with counts, attendance records, and polling/refresh behavior.
- [ ] Build the initial member list and member detail views.
- [ ] Build the device registry and unlink flows.
- [ ] Build ghost-open visibility in the session dashboard.
- [ ] Build the flags queue surface for suspicious attendance review.

## Phase 4 — Classes And Pipeline UI

- [ ] Build the member registration-status pipeline with the four documented columns.
- [ ] Build the classes session screens.
- [ ] Build the group generator panel.
- [ ] Build the persistent draft review board for generated groups.
- [ ] Support move/add/remove/rename interactions in the draft UI.
- [ ] Surface capacity state clearly, including warning and over-cap conditions.
- [ ] Add the admin capacity-exception flow.
- [ ] Show placement reasons such as friendship and grade proximity.
- [ ] Add servant-scoped views so limited roles only see their assigned data.
- [ ] Add servant controls for classes-only and jump-in attendance states.

## Phase 5 — Shared UX And Product Hardening

- [ ] Add AR/EN message catalogs for both apps.
- [ ] Add a language toggle that preserves locale preference.
- [ ] Ensure both apps render correctly in RTL and LTR without layout regressions.
- [ ] Add reusable empty, error, and success states.
- [ ] Add offline-awareness for the public check-in flow.
- [ ] Add error boundaries where route-level failure would otherwise strand the user.
- [ ] Add accessibility passes for keypad, forms, cards, dialogs, and dashboard tables.

## Phase 6 — Integration And Delivery Readiness

- [ ] Map all documented frontend GraphQL operations into client modules.
- [ ] Generate and consume typed GraphQL models once the backend schema is available.
- [ ] Validate role-based admin behavior against backend guards.
- [ ] Validate cookie/session behavior across admin and API subdomains.
- [ ] Validate public-flow behavior across real mobile browsers.
- [ ] Validate locale switching, font rendering, and Arabic content quality.
- [ ] Validate QR token flows end to end for invalid, closed, open, and signup-only cases.
- [ ] Validate device-linking edge cases for known devices, unknown devices, wrong linked members, and relink flows.
- [ ] Validate location-aware check-in edge cases for GPS allowed, denied, unavailable, and clearly remote states.

## Suggested Execution Order

1. Restructure the repo into `apps/*` and `packages/*`.
2. Build shared i18n, styling, and GraphQL foundations.
3. Finish the check-in MVP end to end.
4. Finish the admin MVP end to end.
5. Add classes/pipeline tooling.
6. Harden UX, typing, and cross-subdomain integration.

## Immediate Next Tasks

- [x] Confirm the preferred workspace tool and monorepo structure.
- [x] Scaffold `apps/checkin` and `apps/admin`.
- [x] Add shared package scaffolds for `ui`, `device-id`, and `graphql-types`.
- [x] Set up locale routing and shared styling primitives.
- [ ] Start the public check-in flow before the admin feature set expands.
