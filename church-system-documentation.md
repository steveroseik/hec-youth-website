# Church Management System — Technical Documentation
## Youth Meeting Module · v3.0

> **This is the consolidated master document.** It merges every prior revision —
> the original attendance design, the grade & groups rework, the entry-modes &
> capacity additions, and the location & architecture changes — into one
> authoritative source. There are no separate addendum files; this file is the single
> source of truth. Both teams work from it.

> **Changelog — full history**
>
> **Grade & groups (v1.1 / v2.0)**
> - Grade model: `education_year VARCHAR` → snapshot `grade_value + grade_ref_cycle` with derivation
> - Grade ladder as integers (1–22 + terminal state 99 for Young Adults)
> - Church `current_cycle_year` drives all grade derivation — one admin action per year advances everyone
> - `class_groups` redesigned: `formation_cycle_year` + `cohort_grade_snapshot` immutable identity, `display_name` memorable name
> - Group name pool: themed English/Greek/Latin names (Alpha, Orion, Nova) for instant recall
> - `member_friendships` table: leader-tagged + auto-inferred from shared session history
> - Placement algorithm: friendship-first → grade proximity → new group, with reason surfaced
> - `grade_overridden` flag for members repeating or skipping a year
>
> **Entry modes & attendance types (v1.2)**
> - New attendance statuses: `SIGNUP_ONLY`, `CLASSES_ONLY`, `CLASSES_JUMP_IN`
> - Sign-up link (`/join/[token]`) — register data without attending
> - Servant-initiated classes jump-in and classes-only access
> - `classes_consent` flag drives class-generation eligibility
>
> **Capacity & drafts (v1.2)**
> - Group capacity: global default + per-group override, counts absent members until removed
> - Capacity exceptions require admin approval with a reason
> - `group_generation_drafts` table: group review is now a persistent, editable draft, not a one-shot
>
> **Location & architecture (v1.3)**
> - Location-aware attendance link: GPS geofence (primary) blocks home check-in; denied/unavailable still allowed as UNKNOWN
> - IP geolocation as passive secondary signal, admin-visible only
> - Church geofence config columns
> - **Strict feature-based modular architecture** — one vertical slice per business domain

---

> **How to read this document**
> This documentation is split into four parts delivered as one file. Each team has a dedicated section they can read independently, but both teams must read Part 1 (this section) and Part 2 (Database) as shared ground truth.
>
> - **Part 1** — System overview, architecture decisions, multi-tenancy strategy *(both teams)*
> - **Part 2** — Database schema, entity relationships, indexing strategy *(both teams)*
> - **Part 3** — Backend: NestJS, GraphQL API, auth, business logic *(backend team)*
> - **Part 4** — Frontend: Next.js, check-in kiosk, admin panel, i18n *(frontend team)*

---

# PART 1 — SYSTEM OVERVIEW & ARCHITECTURE

## 1.1 What We Are Building

A church management platform starting with a **Youth Meeting module**. The system handles:

- **Self-service attendance check-in** via QR code / NFC — members identify via phone number and a device fingerprint stored client-side, returning members see their name and tap one confirm button, new visitors register inline
- **Device linking** — a persistent device ID ties a browser/phone to one member record, enabling instant future check-ins with zero typing
- **Attendance status tracking** — every session records whether a device opened the page, confirmed attendance, registered as new, skipped registration, or was never seen
- **Classes management** — members are grouped into classes by education year or friendship clusters, with group history tracked across sessions
- **Admin dashboard** — Super Admins and Class Servants manage members, sessions, devices, and flags from an isolated subdomain

## 1.2 Core Principles Driving Every Decision

**1. Phone number is the universal member identifier.**
No email, no username. Every person in the system is anchored to a phone number. This is what members type when on an unfamiliar device and what admins use to look up records.

**2. Device linking enables zero-friction return visits.**
A returning member on their own phone should check in with one tap. The device ID (a generated token stored in localStorage + cookie + IndexedDB) is mapped to a member server-side. On page load the server resolves who this is and shows their name card immediately.

**3. Attendance state is never binary.**
Every session slot per member is one of: `CONFIRMED`, `NEW_REGISTERED`, `PROMPTED_SKIPPED`, `OPENED_NOT_CONFIRMED`, or `NO_SHOW`. This granularity drives follow-up workflows and prevents members from falling through the cracks.

**4. Multi-tenancy is designed in from day one, activated later.**
Every table carries a `church_id` foreign key. The application layer enforces tenant scoping on every query. Initially there is one church and one `church_id`. When a second church is onboarded, no migration is needed — only deployment configuration changes.

**5. The admin panel is a subdomain, not a route.**
`admin.yourdomain.com` vs `checkin.yourdomain.com`. This allows independent deployment, separate CSP headers, no shared JavaScript bundle, and a clear security boundary. Both are Next.js apps in a monorepo.

## 1.3 System Boundaries

```
┌─────────────────────────────────────────────────────────────┐
│                         MONOREPO                            │
│                                                             │
│  ┌──────────────────┐      ┌───────────────────────────┐   │
│  │  checkin.domain  │      │     admin.domain           │   │
│  │  (Next.js)       │      │     (Next.js)              │   │
│  │                  │      │                            │   │
│  │  /               │      │  /login                    │   │
│  │  /[sessionToken] │      │  /dashboard                │   │
│  │                  │      │  /members                  │   │
│  └────────┬─────────┘      │  /sessions                 │   │
│           │                │  /classes                  │   │
│           │                │  /devices                  │   │
│           │                └──────────────┬─────────────┘   │
│           │                               │                  │
│           └──────────────┬────────────────┘                  │
│                          │                                   │
│              ┌───────────▼────────────┐                      │
│              │   NestJS API           │                      │
│              │   GraphQL + REST       │                      │
│              │   (api.domain)         │                      │
│              └───────────┬────────────┘                      │
│                          │                                   │
│              ┌───────────▼────────────┐                      │
│              │   MySQL Database       │                      │
│              │   (single instance,    │                      │
│              │    multi-tenant ready) │                      │
│              └────────────────────────┘                      │
└─────────────────────────────────────────────────────────────┘
```

## 1.4 Technology Stack

| Layer | Technology | Version | Reason |
|---|---|---|---|
| Backend framework | NestJS | 10.x | Modular, TypeScript-first, GraphQL integration |
| API protocol | GraphQL (Code-first) | via `@nestjs/graphql` + Apollo | Flexible queries, single endpoint, typed schema |
| REST endpoints | NestJS REST controllers | — | Session endpoints (cookies), health checks |
| Database | MySQL | 8.x | Relational integrity for attendance, multi-tenant |
| ORM | TypeORM | 0.3.x | NestJS native, migration support, decorator-based |
| Frontend (check-in) | Next.js | 14.x (App Router) | SSR for fast initial load on mobile |
| Frontend (admin) | Next.js | 14.x (App Router) | Same stack, separate deployment |
| Auth | express-session + connect-mysql2 | — | Server-side sessions for admins |
| i18n | next-intl | 3.x | App Router compatible, RTL support |
| Email | Nodemailer + SMTP | — | Future use, service wired now |

## 1.5 Multi-Tenancy Architecture

The system uses **shared database, tenant-scoped rows** (not schema-per-tenant). Every table that holds church-specific data has a `church_id` column.

**Why this approach:**
- Single database to operate and back up initially
- Easy to migrate to schema-per-tenant later if needed
- All queries are scoped at the TypeORM repository layer using a `TenantAwareRepository` wrapper that injects `church_id` automatically from the request context

**NestJS implementation:**

```typescript
// Every GraphQL resolver and REST controller receives church context
// from a request-scoped provider injected via NestJS DI

@Injectable({ scope: Scope.REQUEST })
export class TenantContext {
  churchId: string;
}
```

A `TenantGuard` middleware reads the subdomain or API key header, resolves `church_id`, and sets it on the request context. Every repository call flows through this context.

**Initially:** `church_id` is a fixed env var (`DEFAULT_CHURCH_ID`). No multi-tenant logic is exercised, but it's never absent from the data.

## 1.6 Session Token Architecture (QR / NFC)

Each meeting session generates a unique, time-limited token. The QR code encodes:

```
https://checkin.yourdomain.com/s/[SESSION_TOKEN]
```

The session token is:
- Generated when a leader creates a meeting session in the admin panel
- A UUID v4 stored in the `sessions` table with `status: OPEN`
- Validated on every check-in request — if the session is `CLOSED` or `EXPIRED`, the API rejects check-ins
- Only active for the duration of the meeting (leaders open and close sessions)

This means a QR link shared in a WhatsApp group before the meeting does nothing until the leader opens the session. A link shared after the session is closed does nothing. This eliminates ghost check-ins from early openers.

## 1.7 Roles and Permissions

| Role | Access | Auth method |
|---|---|---|
| `SUPER_ADMIN` | Full system — all churches, all data, user management | Session login (admin subdomain) |
| `SERVANT` | Their assigned class only — view roster, view attendance for their sessions | Session login (admin subdomain) |
| `MEMBER` | Check-in only — via device ID, no login | Device token (check-in subdomain) |

Role is stored on the `users` table. Guards are applied at the GraphQL resolver level using NestJS `@Roles()` decorator + `RolesGuard`.

## 1.8 Environment Configuration

```bash
# .env (shared base, overridden per environment)

# App
NODE_ENV=development
DEFAULT_CHURCH_ID=uuid-of-church

# Database
DB_HOST=localhost
DB_PORT=3306
DB_NAME=church_mgmt
DB_USER=app_user
DB_PASS=secret

# Session
SESSION_SECRET=long-random-string-min-32-chars
SESSION_MAX_AGE_MS=86400000   # 24 hours

# Admin subdomain (for CORS and cookie domain)
ADMIN_ORIGIN=https://admin.yourdomain.com
CHECKIN_ORIGIN=https://checkin.yourdomain.com
COOKIE_DOMAIN=.yourdomain.com

# Email (Nodemailer — wire now, use later)
SMTP_HOST=smtp.provider.com
SMTP_PORT=587
SMTP_USER=noreply@yourdomain.com
SMTP_PASS=secret

# Feature flags
FEATURE_MULTI_TENANT=false
FEATURE_EMAIL_NOTIFICATIONS=false
```

---

# PART 2 — DATABASE SCHEMA

## 2.1 Entity Overview

```
churches                         ← current_cycle_year + geofence config + default capacity
  └── users (admins, servants)
  └── members (youth)
       ├── grade snapshot         ← grade_value + grade_ref_cycle + grade_overridden
       └── devices (device_id → member)
            └── device_relink_log (coupled audit log)
  └── member_friendships          ← undirected graph: leader-tagged + auto-inferred
  └── sessions (each meeting)
       ├── session_token          ← check-in QR
       ├── signup_token           ← sign-up QR (register without attending)
       └── attendance_records      ← one per device per session
            ├── status            ← CONFIRMED / NEW / SKIPPED / SIGNUP_ONLY / CLASSES_* …
            ├── classes_consent   ← drives class-generation eligibility
            └── location_* + ip_* ← GPS primary, IP secondary signals
  └── class_groups                ← identity + capacity
       ├── formation_cycle_year   ← immutable: when formed
       ├── cohort_grade_snapshot  ← immutable: dominant grade at formation
       ├── capacity_override      ← per-group cap (else church default)
       └── class_group_members    ← live membership (coupled)
  └── classes_sessions
       └── class_session_groups   ← immutable snapshot per published session (coupled)
  └── group_generation_drafts     ← persistent, editable group-review draft
```

## 2.2 Full Schema

### `churches`
```sql
CREATE TABLE churches (
  id                    CHAR(36)          NOT NULL PRIMARY KEY,
  name                  VARCHAR(255)      NOT NULL,
  slug                  VARCHAR(100)      NOT NULL UNIQUE,
  timezone              VARCHAR(100)      NOT NULL DEFAULT 'Africa/Cairo',
  locale                ENUM('ar','en','both') NOT NULL DEFAULT 'both',
  is_active             TINYINT(1)        NOT NULL DEFAULT 1,

  -- ── Grade cycle ─────────────────────────────────────────────────────────
  current_cycle_year    SMALLINT UNSIGNED NOT NULL DEFAULT 2025,
    -- Admin increments this once per year after rollover event (e.g. after summer).
    -- All member grades are derived from this value automatically.
  cycle_rollover_month  TINYINT UNSIGNED  NOT NULL DEFAULT 9,
  cycle_rollover_day    TINYINT UNSIGNED  NOT NULL DEFAULT 1,

  -- ── Class group capacity ────────────────────────────────────────────────
  default_group_capacity TINYINT UNSIGNED NOT NULL DEFAULT 12,
    -- Applied to any group without its own capacity_override.

  -- ── Location / geofence config ──────────────────────────────────────────
  geofence_lat          DECIMAL(10,7)     NULL,
  geofence_lng          DECIMAL(10,7)     NULL,
  geofence_radius_m     INT UNSIGNED      NOT NULL DEFAULT 150,
    -- Radius around church coordinates considered "present". Default 150m.
  geofence_enabled      TINYINT(1)        NOT NULL DEFAULT 0,
    -- 0 = no location evaluation (attendance link behaves with no GPS request).
    -- 1 = evaluate GPS and act on it (block clearly-remote check-ins).
  church_public_ip      VARCHAR(45)       NULL,
    -- Church WiFi public IP. Used as a corroborating presence signal.
  -- ─────────────────────────────────────────────────────────────────────────

  created_at            DATETIME          NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at            DATETIME          NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
```

### `users`
Admin and servant accounts. Members do NOT have user accounts — they have `member` records.

```sql
CREATE TABLE users (
  id            CHAR(36)     NOT NULL PRIMARY KEY,
  church_id     CHAR(36)     NOT NULL,
  email         VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,         -- bcrypt, cost factor 12
  first_name    VARCHAR(100) NOT NULL,
  last_name     VARCHAR(100) NOT NULL,
  role          ENUM('SUPER_ADMIN','SERVANT') NOT NULL,
  is_active     TINYINT(1)   NOT NULL DEFAULT 1,
  last_login_at DATETIME     NULL,
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  CONSTRAINT fk_users_church FOREIGN KEY (church_id) REFERENCES churches(id),
  UNIQUE KEY uq_users_email_church (email, church_id)
);
```

### `members`
Youth members. Phone number is their universal identifier.

**Grade model:** instead of storing a static label, we store a snapshot integer and the
church cycle year it was recorded in. The current grade is always *derived* at query time:
`current_grade = grade_value + (current_cycle_year - grade_ref_cycle)`.
This means the admin increments one number per year and every member auto-advances.
Edge cases (repeating, skipping) are handled with the `grade_overridden` flag + `grade_notes`.

**Grade ladder (integer → label):**
```
1=KG1  2=KG2  3=P1  4=P2  5=P3  6=P4  7=P5  8=P6
9=Prep1  10=Prep2  11=Prep3
12=Sec1  13=Sec2  14=Sec3
15–22 = University Years 1–8
99 = Young Adult (terminal — never auto-incremented)
```

```sql
CREATE TABLE members (
  id                  CHAR(36)          NOT NULL PRIMARY KEY,
  church_id           CHAR(36)          NOT NULL,
  phone               VARCHAR(20)       NOT NULL,
  first_name          VARCHAR(100)      NOT NULL,
  last_name           VARCHAR(100)      NOT NULL,

  -- ── Grade snapshot (replaces education_year) ──────────────────────────
  grade_value         TINYINT UNSIGNED  NULL,
    -- Integer position on the grade ladder at the time of reference.
    -- NULL = not yet collected (new visitor who skipped registration).
  grade_ref_cycle     SMALLINT UNSIGNED NULL,
    -- The church cycle year in which grade_value was recorded.
    -- e.g. 2024 means "they were grade {grade_value} during the 2024 cycle."
  grade_is_confirmed  TINYINT(1)        NOT NULL DEFAULT 0,
    -- 0 = self-reported at check-in. 1 = verified by a leader.
  grade_overridden    TINYINT(1)        NOT NULL DEFAULT 0,
    -- 1 = leader has frozen auto-increment (repeating year, special case).
    -- When set, derived grade = grade_value exactly, no arithmetic applied.
  grade_notes         VARCHAR(500)      NULL,
    -- Context for overrides: "Repeating Prep 2", "Skipped a year", etc.
  -- ─────────────────────────────────────────────────────────────────────────

  registration_status ENUM(
                        'PROMPTED_SKIPPED',    -- opened form, tapped skip
                        'REGISTERED',          -- filled minimum data
                        'FULLY_PROFILED'       -- all optional fields filled
                      ) NOT NULL DEFAULT 'REGISTERED',
  class_status        ENUM(
                        'UNASSIGNED',          -- registered but not in any class
                        'ASSIGNED'             -- in an active class group
                      ) NOT NULL DEFAULT 'UNASSIGNED',
  is_active           TINYINT(1)        NOT NULL DEFAULT 1,
  notes               TEXT              NULL,
  created_at          DATETIME          NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          DATETIME          NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  CONSTRAINT fk_members_church FOREIGN KEY (church_id) REFERENCES churches(id),
  UNIQUE KEY uq_members_phone_church (phone, church_id),
  INDEX idx_members_church       (church_id),
  INDEX idx_members_grade        (church_id, grade_value, grade_ref_cycle),
  INDEX idx_members_class_status (church_id, class_status),
  INDEX idx_members_reg_status   (church_id, registration_status)
);
```

### `devices`
Device fingerprint → member link. One member can have multiple devices (primary + backup). One device belongs to one member.

```sql
CREATE TABLE devices (
  id            CHAR(36)     NOT NULL PRIMARY KEY,
  church_id     CHAR(36)     NOT NULL,
  device_token  VARCHAR(255) NOT NULL,          -- the generated ID stored client-side
  member_id     CHAR(36)     NULL,              -- NULL = device seen but not yet linked
  linked_at     DATETIME     NULL,
  relinked_at   DATETIME     NULL,              -- set when device changes owner
  previous_member_id CHAR(36) NULL,             -- audit: who it was linked to before
  last_seen_at  DATETIME     NULL,
  is_primary    TINYINT(1)   NOT NULL DEFAULT 1,-- first device is primary
  user_agent    VARCHAR(500) NULL,              -- for debugging
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  CONSTRAINT fk_devices_church  FOREIGN KEY (church_id)  REFERENCES churches(id),
  CONSTRAINT fk_devices_member  FOREIGN KEY (member_id)  REFERENCES members(id) ON DELETE SET NULL,
  UNIQUE KEY uq_device_token (device_token),
  INDEX idx_devices_member (member_id),
  INDEX idx_devices_church (church_id)
);
```

### `sessions`
Each meeting is a session. Leaders open and close sessions; the QR encodes the session token.

```sql
CREATE TABLE sessions (
  id            CHAR(36)     NOT NULL PRIMARY KEY,
  church_id     CHAR(36)     NOT NULL,
  session_token VARCHAR(64)  NOT NULL UNIQUE,   -- check-in QR URL: /s/[session_token]
  signup_token  VARCHAR(64)  NULL UNIQUE,        -- sign-up QR URL: /join/[signup_token]
                                                 -- NULL = sign-up not enabled this session
  signup_enabled TINYINT(1)  NOT NULL DEFAULT 0, -- toggles the sign-up link on/off;
                                                 -- auto-set to 0 when session CLOSED
  meeting_type  ENUM('YOUTH_MEETING','SUNDAY_SERVICE','BIBLE_STUDY','CAMP','OTHER')
                             NOT NULL DEFAULT 'YOUTH_MEETING',
  title         VARCHAR(255) NULL,
  status        ENUM('DRAFT','OPEN','CLOSED')   NOT NULL DEFAULT 'DRAFT',
  opened_at     DATETIME     NULL,
  closed_at     DATETIME     NULL,
  scheduled_for DATETIME     NULL,
  created_by    CHAR(36)     NOT NULL,
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  CONSTRAINT fk_sessions_church  FOREIGN KEY (church_id)  REFERENCES churches(id),
  CONSTRAINT fk_sessions_creator FOREIGN KEY (created_by) REFERENCES users(id),
  INDEX idx_sessions_church_status (church_id, status),
  INDEX idx_sessions_token (session_token),
  INDEX idx_sessions_signup_token (signup_token)
);
```

### `attendance_records`
The core audit log. One row per device per session. Updated as the device progresses through states.

```sql
CREATE TABLE attendance_records (
  id              CHAR(36)   NOT NULL PRIMARY KEY,
  church_id       CHAR(36)   NOT NULL,
  session_id      CHAR(36)   NOT NULL,
  member_id       CHAR(36)   NULL,             -- NULL = anonymous (skipped reg)
  device_id       CHAR(36)   NULL,             -- NULL = manual entry by leader
  phone           VARCHAR(20) NULL,            -- captured even if not yet a member
  status          ENUM(
                    -- Self-service check-in lifecycle
                    'OPENED_NOT_CONFIRMED',    -- page loaded, no action taken
                    'PROMPTED_SKIPPED',        -- saw registration form, tapped skip
                    'NEW_REGISTERED',          -- registered and checked in
                    'CONFIRMED',               -- returning member confirmed
                    'MANUAL_ENTRY',            -- leader added manually
                    'NO_SHOW',                 -- member expected but absent
                    -- Entry modes (v1.2)
                    'SIGNUP_ONLY',             -- registered via sign-up link, NOT attending
                    'CLASSES_ONLY',            -- servant-marked: classes, not the meeting
                    'CLASSES_JUMP_IN'          -- servant-marked: joined classes mid-session
                  ) NOT NULL DEFAULT 'OPENED_NOT_CONFIRMED',
  classes_consent TINYINT(1) NOT NULL DEFAULT 0,
                  -- 1 = this person wants classes this session.
                  -- Auto-set for CLASSES_ONLY / CLASSES_JUMP_IN / SIGNUP_ONLY (if opted in).
                  -- For CONFIRMED/NEW: set if member taps "I want classes today".
                  -- Drives the class-generation eligible pool.
  marked_by       CHAR(36)   NULL,
                  -- user_id of servant who initiated a servant-only status.
                  -- NULL for self-service check-ins.
  opened_at       DATETIME   NULL,
  confirmed_at    DATETIME   NULL,
  is_flagged      TINYINT(1) NOT NULL DEFAULT 0,
  flag_reason     VARCHAR(500) NULL,
  flag_resolved   TINYINT(1) NOT NULL DEFAULT 0,

  -- ── Location signals (v1.3) ───────────────────────────────────────────
  location_signal      ENUM('TRUSTED','SUSPICIOUS','UNKNOWN','NOT_COLLECTED')
                       NOT NULL DEFAULT 'NOT_COLLECTED',
  location_source      ENUM('GPS','WIFI','IP','NONE') NULL,
  location_lat         DECIMAL(10,7) NULL,
  location_lng         DECIMAL(10,7) NULL,
  location_accuracy_m  INT UNSIGNED  NULL,        -- GPS accuracy in metres
  location_distance_m  INT UNSIGNED  NULL,        -- computed distance from church
  -- IP secondary signal — admin-visible only, never blocks
  ip_address           VARCHAR(45)  NULL,
  ip_country           VARCHAR(2)   NULL,
  ip_city              VARCHAR(100) NULL,
  ip_is_church_network TINYINT(1)   NOT NULL DEFAULT 0,
  -- ───────────────────────────────────────────────────────────────────────

  notes           TEXT       NULL,
  created_at      DATETIME   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME   NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  CONSTRAINT fk_ar_church    FOREIGN KEY (church_id)  REFERENCES churches(id),
  CONSTRAINT fk_ar_session   FOREIGN KEY (session_id) REFERENCES sessions(id),
  CONSTRAINT fk_ar_member    FOREIGN KEY (member_id)  REFERENCES members(id) ON DELETE SET NULL,
  CONSTRAINT fk_ar_device    FOREIGN KEY (device_id)  REFERENCES devices(id) ON DELETE SET NULL,
  CONSTRAINT fk_ar_marked_by FOREIGN KEY (marked_by)  REFERENCES users(id)   ON DELETE SET NULL,

  -- One record per device per session
  UNIQUE KEY uq_ar_device_session (device_id, session_id),
  INDEX idx_ar_session   (session_id),
  INDEX idx_ar_member    (member_id),
  INDEX idx_ar_church    (church_id),
  INDEX idx_ar_status    (session_id, status),
  INDEX idx_ar_consent   (session_id, classes_consent),
  INDEX idx_ar_flagged   (church_id, is_flagged, flag_resolved),
  INDEX idx_ar_location  (church_id, location_signal)
);
```

### `class_groups`
Persistent named groups. A group has two layers of identity:
- **Immutable identity** (`formation_cycle_year` + `cohort_grade_snapshot`): permanently records when the group was formed and what grade its founding members were in. Never changes.
- **Display identity** (`display_name`): the memorable name used day-to-day — drawn from a curated pool of punchy English/Greek/Latin names. Servant can rename anytime.

The **full label** is always derived: `"{display_name} · {grade_label(cohort_grade_snapshot)} · {formation_cycle_year}"` e.g. `"Orion · Prep 2 · 2024"`.

```sql
CREATE TABLE class_groups (
  id                    CHAR(36)          NOT NULL PRIMARY KEY,
  church_id             CHAR(36)          NOT NULL,

  -- ── Immutable identity (set at creation, never changes) ─────────────────
  formation_cycle_year  SMALLINT UNSIGNED NOT NULL,
    -- Church cycle year in which this group was formed. e.g. 2024.
    -- Combined with display_name, permanently identifies this cohort.
  cohort_grade_snapshot TINYINT UNSIGNED  NULL,
    -- Median grade_value of founding members at formation time.
    -- Historical record only — used for labeling, not for placement logic.
    -- NULL if group was formed with members of mixed or unknown grades.
  -- ─────────────────────────────────────────────────────────────────────────

  -- ── Display identity (mutable) ───────────────────────────────────────────
  display_name          VARCHAR(100)      NOT NULL,
    -- Memorable name drawn from the curated name pool.
    -- e.g. "Alpha", "Orion", "Nova", "Storm", "Ember", "Titan"
    -- System assigns next available name; servant can override.
  name_is_custom        TINYINT(1)        NOT NULL DEFAULT 0,
    -- 0 = system-assigned from pool. 1 = servant renamed it manually.
  -- ─────────────────────────────────────────────────────────────────────────

  -- ── Capacity (v1.2) ──────────────────────────────────────────────────────
  capacity_override         TINYINT UNSIGNED NULL,
    -- NULL = use church.default_group_capacity. Set to override for this group.
  capacity_override_reason  VARCHAR(500) NULL,
    -- Required when capacity_override exceeds the church default.
  -- ─────────────────────────────────────────────────────────────────────────

  servant_id            CHAR(36)          NULL,
  is_active             TINYINT(1)        NOT NULL DEFAULT 1,
  sort_order            INT               NOT NULL DEFAULT 0,
  notes                 TEXT              NULL,
  created_at            DATETIME          NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at            DATETIME          NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  CONSTRAINT fk_cg_church  FOREIGN KEY (church_id)  REFERENCES churches(id),
  CONSTRAINT fk_cg_servant FOREIGN KEY (servant_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_cg_church      (church_id),
  INDEX idx_cg_active      (church_id, is_active)
);
```

### `member_friendships`
Undirected graph of known social connections between members.
Used by the group placement algorithm to keep friends together.

```sql
CREATE TABLE member_friendships (
  id            CHAR(36)         NOT NULL PRIMARY KEY,
  church_id     CHAR(36)         NOT NULL,
  member_id_a   CHAR(36)         NOT NULL,
  member_id_b   CHAR(36)         NOT NULL,
    -- Always stored with member_id_a < member_id_b (sorted) to enforce undirectedness.
  source        ENUM(
                  'LEADER_TAGGED',      -- leader explicitly linked them
                  'SAME_GROUP_HISTORY', -- auto-inferred: shared 3+ class sessions
                  'SELF_REPORTED'       -- future: member declared it at check-in
                ) NOT NULL DEFAULT 'LEADER_TAGGED',
  strength      TINYINT UNSIGNED NOT NULL DEFAULT 1,
    -- 1 = weak (just inferred). 2 = moderate. 3 = strong (leader-confirmed).
    -- Auto-inferred links increment strength each shared session, capped at 3.
  created_at    DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  CONSTRAINT fk_mf_church   FOREIGN KEY (church_id)   REFERENCES churches(id),
  CONSTRAINT fk_mf_member_a FOREIGN KEY (member_id_a) REFERENCES members(id),
  CONSTRAINT fk_mf_member_b FOREIGN KEY (member_id_b) REFERENCES members(id),
  UNIQUE KEY uq_friendship (church_id, member_id_a, member_id_b),
  INDEX idx_mf_a (member_id_a),
  INDEX idx_mf_b (member_id_b)
);
```

### `class_group_members`
Current membership — which member is in which group right now.

```sql
CREATE TABLE class_group_members (
  id            CHAR(36)   NOT NULL PRIMARY KEY,
  church_id     CHAR(36)   NOT NULL,
  group_id      CHAR(36)   NOT NULL,
  member_id     CHAR(36)   NOT NULL,
  joined_at     DATETIME   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  left_at       DATETIME   NULL,               -- soft history when moved

  -- ── Capacity exception (v1.2) ─────────────────────────────────────────
  capacity_exception      TINYINT(1)   NOT NULL DEFAULT 0,
    -- 1 = this assignment was allowed despite the group being at capacity.
  capacity_exception_by   CHAR(36)     NULL,    -- admin who approved it
  capacity_exception_note VARCHAR(500) NULL,    -- required reason
  -- ───────────────────────────────────────────────────────────────────────

  CONSTRAINT fk_cgm_church  FOREIGN KEY (church_id)  REFERENCES churches(id),
  CONSTRAINT fk_cgm_group   FOREIGN KEY (group_id)   REFERENCES class_groups(id),
  CONSTRAINT fk_cgm_member  FOREIGN KEY (member_id)  REFERENCES members(id),
  CONSTRAINT fk_cgm_exc_by  FOREIGN KEY (capacity_exception_by) REFERENCES users(id) ON DELETE SET NULL,
  UNIQUE KEY uq_cgm_member_active (member_id, left_at),  -- one active group per member
  INDEX idx_cgm_group (group_id),
  INDEX idx_cgm_member (member_id)
);
```

### `classes_sessions`
Each time classes are held, it's a classes session — linked to a meeting session.

```sql
CREATE TABLE classes_sessions (
  id              CHAR(36)   NOT NULL PRIMARY KEY,
  church_id       CHAR(36)   NOT NULL,
  session_id      CHAR(36)   NOT NULL,          -- the parent meeting session
  status          ENUM('DRAFT','PUBLISHED','ARCHIVED') NOT NULL DEFAULT 'DRAFT',
  generated_at    DATETIME   NULL,
  published_at    DATETIME   NULL,
  generated_by    CHAR(36)   NULL,              -- user who triggered generation
  created_at      DATETIME   NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT fk_cs_church  FOREIGN KEY (church_id)  REFERENCES churches(id),
  CONSTRAINT fk_cs_session FOREIGN KEY (session_id) REFERENCES sessions(id),
  INDEX idx_cs_church (church_id)
);
```

### `class_session_groups`
Snapshot: which members were in which group for a specific classes session. Immutable once published.

```sql
CREATE TABLE class_session_groups (
  id                  CHAR(36)   NOT NULL PRIMARY KEY,
  church_id           CHAR(36)   NOT NULL,
  classes_session_id  CHAR(36)   NOT NULL,
  group_id            CHAR(36)   NOT NULL,
  member_id           CHAR(36)   NOT NULL,
  is_new_to_group     TINYINT(1) NOT NULL DEFAULT 0,  -- moved/added this session
  created_at          DATETIME   NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT fk_csg_church   FOREIGN KEY (church_id)          REFERENCES churches(id),
  CONSTRAINT fk_csg_cs       FOREIGN KEY (classes_session_id) REFERENCES classes_sessions(id),
  CONSTRAINT fk_csg_group    FOREIGN KEY (group_id)           REFERENCES class_groups(id),
  CONSTRAINT fk_csg_member   FOREIGN KEY (member_id)          REFERENCES members(id),
  UNIQUE KEY uq_csg_member_session (classes_session_id, member_id),
  INDEX idx_csg_cs (classes_session_id),
  INDEX idx_csg_group (group_id)
);
```

### `device_relink_log`
Audit trail for every device re-link event. Never deleted.

```sql
CREATE TABLE device_relink_log (
  id                  CHAR(36)   NOT NULL PRIMARY KEY,
  church_id           CHAR(36)   NOT NULL,
  device_id           CHAR(36)   NOT NULL,
  from_member_id      CHAR(36)   NULL,
  to_member_id        CHAR(36)   NOT NULL,
  initiated_by        ENUM('MEMBER_SELF','ADMIN') NOT NULL,
  initiated_by_user   CHAR(36)   NULL,
  reason              VARCHAR(500) NULL,
  created_at          DATETIME   NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT fk_drl_church FOREIGN KEY (church_id) REFERENCES churches(id),
  INDEX idx_drl_device (device_id),
  INDEX idx_drl_member (to_member_id)
);
```

### `group_generation_drafts`
Persists the proposed group layout between generation and publishing, so the admin can
edit it freely across page refreshes. One active draft per classes session.

```sql
CREATE TABLE group_generation_drafts (
  id                  CHAR(36)   NOT NULL PRIMARY KEY,
  church_id           CHAR(36)   NOT NULL,
  classes_session_id  CHAR(36)   NOT NULL UNIQUE,
    -- One draft per classes session. Regenerating overwrites this row.
  draft_data          JSON       NOT NULL,
    -- Full serialised ProposedGroupLayout. Restored verbatim on page refresh —
    -- the algorithm is not re-run unless the admin explicitly regenerates.
  generated_at        DATETIME   NOT NULL,
  generated_by        CHAR(36)   NOT NULL,
  last_edited_at      DATETIME   NULL,
  last_edited_by      CHAR(36)   NULL,
  status              ENUM('ACTIVE','PUBLISHED','DISCARDED') NOT NULL DEFAULT 'ACTIVE',
  created_at          DATETIME   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          DATETIME   NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  CONSTRAINT fk_ggd_church  FOREIGN KEY (church_id)          REFERENCES churches(id),
  CONSTRAINT fk_ggd_cs      FOREIGN KEY (classes_session_id) REFERENCES classes_sessions(id),
  CONSTRAINT fk_ggd_gen_by  FOREIGN KEY (generated_by)       REFERENCES users(id),
  CONSTRAINT fk_ggd_edit_by FOREIGN KEY (last_edited_by)     REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_ggd_church (church_id)
);
```

## 2.3 Indexes Strategy Summary

- All tenant-scoped queries filter by `church_id` first — every meaningful table has `INDEX idx_*_church (church_id)`
- `attendance_records` is the hottest table — indexed on `(session_id, status)` for dashboard counts and `(church_id, is_flagged, flag_resolved)` for the flags queue
- `devices.device_token` is `UNIQUE` — the most frequent lookup on the check-in path hits a unique index
- `members.phone + church_id` is `UNIQUE` — phone lookup on the check-in path hits a unique index
- `members.(church_id, grade_value, grade_ref_cycle)` — composite index for grade-range queries used in group generation
- `member_friendships.(member_id_a)` and `(member_id_b)` — both directions indexed separately since the undirected constraint is enforced at insert time, not query time
- `class_groups.(church_id, is_active)` — dashboard and generation queries always filter active groups
- `attendance_records.(session_id, classes_consent)` — group generation pulls the eligible pool by consent
- `attendance_records.(church_id, location_signal)` — admin location-history and suspicious-checkin views
- `sessions.signup_token` — unique index for the sign-up link lookup path
- `group_generation_drafts.classes_session_id` — unique; one active draft per classes session

## 2.4 TypeORM Entity Naming Convention

```
Entity class name  → PascalCase    e.g. AttendanceRecord
Table name         → snake_case    e.g. attendance_records
Column names       → snake_case    e.g. created_at
Relation names     → camelCase     e.g. member.attendanceRecords
GraphQL type names → PascalCase    e.g. AttendanceRecord
GraphQL field names→ camelCase     e.g. confirmedAt
```
# PART 3 — BACKEND: NestJS + GraphQL

## 3.1 Project Structure — Feature-Based Modular Architecture

**Architecture standard:** every database table or distinct business concept gets its own
standalone vertical slice — a dedicated folder with its own Module, Service, and Resolver
(or Controller), plus its entity and DTOs. Different business domains are never combined
into generic "operations" modules.

**The only exception:** an entity that is extremely small, simple, will never expand, and is
naturally owned by another domain (an audit log, a pure snapshot table, static lookup) may
be coupled inside its parent module to avoid pointless boilerplate.

```
apps/api/src/
  main.ts
  app.module.ts                    ← imports all feature modules
  config/
    database.config.ts
    session.config.ts
    cors.config.ts

  common/                          ← cross-cutting, NOT a business domain
    decorators/  (roles, current-user, church-id, public)
    guards/      (roles, session-auth, tenant)
    interceptors/(tenant)
    filters/     (graphql-exception)
    types/       (pagination, context)

  tenant/                          ← TenantContext provider (cross-cutting)
    tenant.module.ts
    tenant.service.ts
    tenant-context.provider.ts

  # ─────────────── FEATURE SLICES (one per business domain) ───────────────

  churches/
    churches.module.ts  ·  churches.service.ts  ·  churches.resolver.ts
    church.entity.ts  ·  dto/

  users/
    users.module.ts  ·  users.service.ts  ·  users.resolver.ts
    user.entity.ts  ·  dto/

  auth/
    auth.module.ts  ·  auth.service.ts  ·  auth.resolver.ts
    auth.controller.ts             ← REST for cookie login/logout
    strategies/session.strategy.ts  ·  dto/

  members/
    members.module.ts  ·  members.service.ts  ·  members.resolver.ts
    member.entity.ts  ·  members.loader.ts (DataLoader)  ·  dto/

  devices/
    devices.module.ts  ·  devices.service.ts  ·  devices.resolver.ts
    device.entity.ts
    device-relink-log.entity.ts    ← COUPLED: audit log lives here
    dto/

  friendships/
    friendships.module.ts  ·  friendships.service.ts  ·  friendships.resolver.ts
    friendship-inference.job.ts
    member-friendship.entity.ts  ·  dto/

  sessions/
    sessions.module.ts  ·  sessions.service.ts  ·  sessions.resolver.ts
    session.entity.ts  ·  dto/

  attendance/
    attendance.module.ts  ·  attendance.service.ts  ·  attendance.resolver.ts
    attendance-record.entity.ts
    dto/ (record-open, confirm-checkin, register-checkin, skip-checkin)

  signup/                          ← distinct entry intent: register without attending
    signup.module.ts  ·  signup.service.ts  ·  signup.resolver.ts
    dto/signup-only.input.ts
    # No own entity — operates on Member + AttendanceRecord via their services

  classes-access/                  ← servant-only special access
    classes-access.module.ts  ·  classes-access.service.ts  ·  classes-access.resolver.ts
    dto/ (mark-classes-only, mark-jump-in)
    # Operates on AttendanceRecord + group assignment

  location/                        ← geofence + IP, called by other modules
    location.module.ts  ·  location.service.ts  ·  ip-geolocation.service.ts
    geo/haversine.util.ts  ·  geo/GeoLite2-City.mmdb
    dto/location-signal.input.ts
    # No own entity — writes location_* / ip_* columns on AttendanceRecord

  class-groups/
    class-groups.module.ts  ·  class-groups.service.ts  ·  class-groups.resolver.ts
    class-group.entity.ts
    class-group-member.entity.ts   ← COUPLED: membership of the group
    capacity.utils.ts  ·  dto/

  classes-sessions/
    classes-sessions.module.ts  ·  classes-sessions.service.ts  ·  classes-sessions.resolver.ts
    classes-session.entity.ts
    class-session-group.entity.ts  ← COUPLED: immutable snapshot
    dto/

  group-generation/                ← the placement algorithm (produces layouts)
    group-generation.module.ts  ·  group-generation.service.ts  ·  group-generation.resolver.ts
    dto/proposed-group-layout.type.ts

  group-drafts/                    ← persistence + editing of a proposed layout
    group-drafts.module.ts  ·  group-drafts.service.ts  ·  group-drafts.resolver.ts
    group-generation-draft.entity.ts  ·  dto/
    # publishGroups lives here — it consumes a draft and commits it

  notifications/
    notifications.module.ts  ·  notifications.service.ts  ·  email.service.ts
    # Wired, no-op until feature flag enabled

packages/
  grade-utils/                     ← SHARED: grade ladder, derivation, group name pool
    src/index.ts  ·  src/group-names.ts
  graphql-types/                   ← generated TS types from schema
  device-id/                       ← client device ID logic (used by frontend)
```

### Module dependency rules

Modules communicate only through injected services, never by reaching into another module's
repositories directly. This keeps each slice independently testable and replaceable.

```
SignupModule          → MembersModule, SessionsModule, DevicesModule, LocationModule
ClassesAccessModule   → AttendanceModule, ClassGroupsModule, MembersModule
AttendanceModule      → DevicesModule, SessionsModule, MembersModule, LocationModule
GroupGenerationModule → AttendanceModule, FriendshipsModule, ClassGroupsModule, ClassesSessionsModule
GroupDraftsModule     → GroupGenerationModule, ClassGroupsModule, ClassesSessionsModule
LocationModule        → ChurchesModule (reads geofence config)
FriendshipsModule     → ClassesSessionsModule (reads snapshots for inference)
```

### Why this scales to the full church system

When you later add Sunday service, Bible study, camps, and events, each becomes its own
slice (`SundayServiceModule`, `CampsModule`, …) that reuses the shared services
(`MembersModule`, `DevicesModule`, `LocationModule`, `AttendanceModule`) without modifying
them. The youth module is never touched when a new meeting type is added. Features are
added, not edited in.


## 3.2 Bootstrap and Middleware

```typescript
// main.ts
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';
import * as session from 'express-session';
import * as MySQLStore from 'connect-mysql2';
import { ConfigService } from '@nestjs/config';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);

  // Session store (MySQL-backed — survives restarts)
  const Store = MySQLStore(session);
  app.use(
    session({
      secret: config.get('SESSION_SECRET'),
      resave: false,
      saveUninitialized: false,
      store: new Store({
        host: config.get('DB_HOST'),
        user: config.get('DB_USER'),
        password: config.get('DB_PASS'),
        database: config.get('DB_NAME'),
        clearExpired: true,
        checkExpirationInterval: 900000, // 15 min
        expiration: Number(config.get('SESSION_MAX_AGE_MS')),
      }),
      cookie: {
        httpOnly: true,
        secure: config.get('NODE_ENV') === 'production',
        sameSite: 'lax',
        domain: config.get('COOKIE_DOMAIN'),  // .yourdomain.com — shared across subdomains
        maxAge: Number(config.get('SESSION_MAX_AGE_MS')),
      },
      name: 'cms.sid',
    }),
  );

  // CORS — admin and checkin origins only
  app.enableCors({
    origin: [
      config.get('ADMIN_ORIGIN'),
      config.get('CHECKIN_ORIGIN'),
    ],
    credentials: true,
    methods: ['GET', 'POST', 'OPTIONS'],
  });

  // Global validation pipe
  app.useGlobalPipes(new ValidationPipe({
    whitelist: true,           // strip unknown fields
    forbidNonWhitelisted: true,
    transform: true,
  }));

  await app.listen(3001);
}
bootstrap();
```

## 3.3 Tenant Context

Every request carries a `church_id`. Initially resolved from `DEFAULT_CHURCH_ID` env var. In multi-tenant mode, resolved from subdomain header.

```typescript
// tenant/tenant-context.provider.ts
import { Injectable, Scope } from '@nestjs/common';

@Injectable({ scope: Scope.REQUEST })
export class TenantContext {
  churchId: string;
}
```

```typescript
// common/guards/tenant.guard.ts
@Injectable()
export class TenantGuard implements CanActivate {
  constructor(
    private readonly tenantContext: TenantContext,
    private readonly configService: ConfigService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();

    if (this.configService.get('FEATURE_MULTI_TENANT') === 'true') {
      // Future: resolve from req.hostname, API key, or JWT claim
      const churchId = this.resolveFromHost(req.hostname);
      if (!churchId) throw new UnauthorizedException('Unknown church');
      this.tenantContext.churchId = churchId;
    } else {
      this.tenantContext.churchId = this.configService.get('DEFAULT_CHURCH_ID');
    }

    return true;
  }

  private resolveFromHost(hostname: string): string | null {
    // Future: lookup slug in DB e.g. "gracecoptic.yourdomain.com" → church_id
    return null;
  }
}
```

Apply globally in `app.module.ts`:

```typescript
providers: [
  { provide: APP_GUARD, useClass: TenantGuard },
  { provide: APP_GUARD, useClass: SessionAuthGuard },
  { provide: APP_GUARD, useClass: RolesGuard },
],
```

## 3.4 Authentication

Admins and servants log in via a REST endpoint that sets an httpOnly session cookie. GraphQL is used for data operations; cookie is sent with every subsequent request.

```typescript
// auth/auth.controller.ts
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  async login(
    @Body() dto: LoginDto,
    @Session() session: Record<string, any>,
    @ChurchId() churchId: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const user = await this.authService.validateUser(dto.email, dto.password, churchId);
    if (!user) throw new UnauthorizedException('Invalid credentials');

    session.userId = user.id;
    session.churchId = churchId;
    session.role = user.role;

    return { ok: true, role: user.role };
  }

  @Post('logout')
  async logout(@Session() session: Record<string, any>, @Res() res: Response) {
    session.destroy(() => {
      res.clearCookie('cms.sid');
      res.json({ ok: true });
    });
  }

  @Get('me')
  @UseGuards(SessionAuthGuard)
  async me(@CurrentUser() user: User) {
    return user;
  }
}
```

```typescript
// auth/auth.service.ts
@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User) private readonly userRepo: Repository<User>,
  ) {}

  async validateUser(email: string, password: string, churchId: string) {
    const user = await this.userRepo.findOne({
      where: { email, churchId, isActive: true },
    });
    if (!user) return null;

    const valid = await bcrypt.compare(password, user.passwordHash);
    return valid ? user : null;
  }
}
```

```typescript
// common/guards/session-auth.guard.ts
// Only guards routes that require a logged-in user.
// The check-in flow (members) is NOT guarded — it uses device tokens instead.
@Injectable()
export class SessionAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = GqlExecutionContext.create(context).getContext().req
              ?? context.switchToHttp().getRequest();

    // Public resolvers bypass this guard (decorated with @Public())
    if (Reflect.getMetadata(IS_PUBLIC_KEY, context.getHandler())) return true;

    if (!req.session?.userId) throw new UnauthorizedException();
    return true;
  }
}
```

```typescript
// common/decorators/roles.decorator.ts
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

// Usage on resolver:
@Roles(Role.SUPER_ADMIN)
@Mutation(() => Member)
async deleteMember(@Args('id') id: string) { ... }
```

## 3.5 GraphQL Schema (Code-First Types)

### Shared scalars and enums

```typescript
// common/types/pagination.type.ts
@ObjectType()
export class PageInfo {
  @Field() hasNextPage: boolean;
  @Field() hasPreviousPage: boolean;
  @Field(() => Int) total: number;
}

// Reuse per entity:
@ObjectType()
export class MembersConnection {
  @Field(() => [Member]) nodes: Member[];
  @Field(() => PageInfo) pageInfo: PageInfo;
}
```

```typescript
// Enums — registered globally in AppModule
export enum AttendanceStatus {
  OPENED_NOT_CONFIRMED = 'OPENED_NOT_CONFIRMED',
  PROMPTED_SKIPPED     = 'PROMPTED_SKIPPED',
  NEW_REGISTERED       = 'NEW_REGISTERED',
  CONFIRMED            = 'CONFIRMED',
  MANUAL_ENTRY         = 'MANUAL_ENTRY',
  NO_SHOW              = 'NO_SHOW',
}
registerEnumType(AttendanceStatus, { name: 'AttendanceStatus' });
```

### Member type

```typescript
@ObjectType()
export class Member {
  @Field(() => ID)   id: string;
  @Field()           phone: string;
  @Field()           firstName: string;
  @Field()           lastName: string;
  // Grade snapshot — replaces educationYear
  @Field(() => Int, { nullable: true }) gradeValue?: number;
  @Field(() => Int, { nullable: true }) gradeRefCycle?: number;
  @Field({ nullable: true })           gradeNotes?: string;
  @Field()                             gradeIsConfirmed: boolean;
  @Field()                             gradeOverridden: boolean;
  // Resolved fields (derived at query time from church.currentCycleYear)
  @Field(() => Int, { nullable: true }) currentGrade?: number;
  @Field({ nullable: true })            currentGradeLabel?: string;
  @Field({ nullable: true })            currentGradeLabelAr?: string;
  @Field(() => MemberRegistrationStatus) registrationStatus: MemberRegistrationStatus;
  @Field(() => ClassStatus)              classStatus: ClassStatus;
  @Field()           createdAt: Date;
  @Field()           updatedAt: Date;

  // Resolved fields (via DataLoader to avoid N+1)
  @Field(() => ClassGroup, { nullable: true })  currentGroup?: ClassGroup;
  @Field(() => [AttendanceRecord])              recentAttendance: AttendanceRecord[];
  @Field(() => Device, { nullable: true })      primaryDevice?: Device;
}
```

### Session type

```typescript
@ObjectType()
export class Session {
  @Field(() => ID)   id: string;
  @Field()           sessionToken: string;
  @Field(() => MeetingType) meetingType: MeetingType;
  @Field({ nullable: true }) title?: string;
  @Field(() => SessionStatus) status: SessionStatus;
  @Field({ nullable: true }) openedAt?: Date;
  @Field({ nullable: true }) closedAt?: Date;
  @Field({ nullable: true }) scheduledFor?: Date;

  // Dashboard computed fields
  @Field(() => Int) totalConfirmed: number;
  @Field(() => Int) totalNew: number;
  @Field(() => Int) totalSkipped: number;
  @Field(() => Int) totalOpenedNotConfirmed: number;
  @Field(() => Int) totalFlagged: number;
}
```

## 3.6 Check-In Flow — GraphQL Mutations

These are the **public** mutations — no session auth required, called from the check-in subdomain.

### Step 1: Record page open

Called immediately when the check-in page loads. This is what enables ghost tracking.

```typescript
// attendance/dto/record-open.input.ts
@InputType()
export class RecordOpenInput {
  @Field() sessionToken: string;
  @Field() deviceToken: string;
  @Field({ nullable: true }) userAgent?: string;
}

// attendance/attendance.resolver.ts
@Public()
@Mutation(() => RecordOpenResult)
async recordAttendanceOpen(
  @Args('input') input: RecordOpenInput,
  @ChurchId() churchId: string,
): Promise<RecordOpenResult> {
  return this.attendanceService.recordOpen(input, churchId);
}
```

```typescript
// attendance/attendance.service.ts
async recordOpen(input: RecordOpenInput, churchId: string): Promise<RecordOpenResult> {
  // 1. Validate session is OPEN
  const session = await this.sessionsService.findByToken(input.sessionToken, churchId);
  if (!session || session.status !== SessionStatus.OPEN) {
    return { sessionStatus: session?.status ?? 'NOT_FOUND', member: null, device: null };
  }

  // 2. Upsert device
  let device = await this.devicesService.findOrCreateDevice(input.deviceToken, churchId, input.userAgent);

  // 3. Upsert attendance record with OPENED_NOT_CONFIRMED
  // Idempotent — if called again (e.g. page refresh), updates last_seen but doesn't duplicate
  const existing = await this.attendanceRepo.findOne({
    where: { deviceId: device.id, sessionId: session.id }
  });
  if (!existing) {
    await this.attendanceRepo.save({
      id: uuid(),
      churchId,
      sessionId: session.id,
      deviceId: device.id,
      memberId: device.memberId ?? null,
      phone: device.member?.phone ?? null,
      status: AttendanceStatus.OPENED_NOT_CONFIRMED,
      openedAt: new Date(),
    });
  }

  // 4. Return linked member if device is known
  const member = device.memberId
    ? await this.membersService.findById(device.memberId, churchId)
    : null;

  return { sessionStatus: session.status, member, device, session };
}
```

```typescript
// The result type tells the frontend what screen to show
@ObjectType()
export class RecordOpenResult {
  @Field(() => String)              sessionStatus: string;
  @Field(() => Member, { nullable: true })  member?: Member;
  @Field(() => Device, { nullable: true })  device?: Device;
  @Field(() => Session, { nullable: true }) session?: Session;
}
```

### Step 2a: Confirm check-in (returning member)

```typescript
@InputType()
export class ConfirmCheckinInput {
  @Field() sessionToken: string;
  @Field() deviceToken: string;
}

@Public()
@Mutation(() => AttendanceRecord)
async confirmCheckin(
  @Args('input') input: ConfirmCheckinInput,
  @ChurchId() churchId: string,
): Promise<AttendanceRecord> {
  return this.attendanceService.confirmCheckin(input, churchId);
}
```

```typescript
async confirmCheckin(input: ConfirmCheckinInput, churchId: string) {
  const { session, device } = await this.resolveSessionAndDevice(input, churchId);

  // Guard: session must be open
  if (session.status !== SessionStatus.OPEN) throw new BadRequestException('Session is not open');

  // Guard: device must be linked
  if (!device.memberId) throw new BadRequestException('Device not linked to a member');

  // Guard: already confirmed?
  const record = await this.attendanceRepo.findOneOrFail({
    where: { deviceId: device.id, sessionId: session.id }
  });
  if ([AttendanceStatus.CONFIRMED, AttendanceStatus.NEW_REGISTERED].includes(record.status)) {
    return record; // Idempotent — return existing confirmed record
  }

  // Update record
  record.status = AttendanceStatus.CONFIRMED;
  record.confirmedAt = new Date();
  record.memberId = device.memberId;
  await this.attendanceRepo.save(record);

  // Update device last seen
  await this.devicesService.updateLastSeen(device.id);

  return record;
}
```

### Step 2b: Register new member and check in

```typescript
@InputType()
export class RegisterCheckinInput {
  @Field() sessionToken: string;
  @Field() deviceToken: string;
  @Field() phone: string;
  @Field() firstName: string;
  @Field() lastName: string;
  // Grade info — gradeRefCycle comes from session's church.currentCycleYear,
  // passed back by the frontend (never trusted to compute server-side from client clock)
  @Field(() => Int, { nullable: true }) gradeValue?: number;
  @Field(() => Int, { nullable: true }) gradeRefCycle?: number;
}

@Public()
@Mutation(() => AttendanceRecord)
async registerAndCheckin(
  @Args('input') input: RegisterCheckinInput,
  @ChurchId() churchId: string,
): Promise<AttendanceRecord> {
  return this.attendanceService.registerAndCheckin(input, churchId);
}
```

```typescript
async registerAndCheckin(input: RegisterCheckinInput, churchId: string) {
  // Check phone not already registered
  const existing = await this.membersService.findByPhone(input.phone, churchId);
  if (existing) throw new ConflictException('Phone already registered');

  // Create member
  const member = await this.membersService.create({
    churchId,
    phone: input.phone,
    firstName: input.firstName,
    lastName: input.lastName,
    gradeValue:    input.gradeValue ?? null,
    gradeRefCycle: input.gradeRefCycle ?? null,
    registrationStatus: MemberRegistrationStatus.REGISTERED,
    classStatus: ClassStatus.UNASSIGNED,
  });

  // Link device to member
  await this.devicesService.linkToMember(input.deviceToken, member.id, churchId);

  // Update attendance record
  const session = await this.sessionsService.findByToken(input.sessionToken, churchId);
  const device  = await this.devicesService.findByToken(input.deviceToken, churchId);
  const record  = await this.attendanceRepo.findOne({
    where: { deviceId: device.id, sessionId: session.id }
  });

  record.status      = AttendanceStatus.NEW_REGISTERED;
  record.confirmedAt = new Date();
  record.memberId    = member.id;
  record.phone       = input.phone;
  await this.attendanceRepo.save(record);

  return record;
}
```

### Step 2c: Skip registration

```typescript
@Public()
@Mutation(() => AttendanceRecord)
async skipAndCheckin(
  @Args('input') input: SkipCheckinInput,
  @ChurchId() churchId: string,
): Promise<AttendanceRecord> {
  const { session, device } = await this.resolveSessionAndDevice(input, churchId);
  const record = await this.attendanceRepo.findOneOrFail({
    where: { deviceId: device.id, sessionId: session.id }
  });
  record.status      = AttendanceStatus.PROMPTED_SKIPPED;
  record.confirmedAt = new Date();
  // Note: do NOT link device — member hasn't identified themselves
  await this.attendanceRepo.save(record);
  return record;
}
```

### Device re-link

```typescript
@Public()
@Mutation(() => Device)
async relinkDevice(
  @Args('input') input: RelinkDeviceInput,
  @ChurchId() churchId: string,
): Promise<Device> {
  // input: { deviceToken, phone }
  const member = await this.membersService.findByPhone(input.phone, churchId);
  if (!member) throw new NotFoundException('No account with that phone number');

  return this.devicesService.relink(input.deviceToken, member.id, churchId);
}
```

```typescript
// devices/devices.service.ts
async relink(deviceToken: string, toMemberId: string, churchId: string) {
  const device = await this.findOrCreateDevice(deviceToken, churchId);
  const fromMemberId = device.memberId;

  // Log the relink event
  await this.relinkLogRepo.save({
    id: uuid(),
    churchId,
    deviceId: device.id,
    fromMemberId,
    toMemberId,
    initiatedBy: 'MEMBER_SELF',
    createdAt: new Date(),
  });

  // Flag for admin review if it was already linked to someone else
  if (fromMemberId && fromMemberId !== toMemberId) {
    // Create a flag on the current open session's attendance record
    await this.flagDeviceRelink(device.id, fromMemberId, toMemberId, churchId);
  }

  device.memberId       = toMemberId;
  device.relinkedAt     = fromMemberId ? new Date() : null;
  device.previousMemberId = fromMemberId;
  return this.deviceRepo.save(device);
}
```

## 3.7 Admin GraphQL Queries

These require session auth and servant/admin role.

### Member pipeline queries

```typescript
// The four states filter — core to the classes feature
@Query(() => MembersByStatusResult)
@Roles(Role.SUPER_ADMIN, Role.SERVANT)
async membersByRegistrationStatus(
  @ChurchId() churchId: string,
): Promise<MembersByStatusResult> {
  const [unregistered, newRegistered, registeredUnassigned, inClass] = await Promise.all([
    // Devices opened link but member skipped — tracked via attendance records
    this.attendanceRepo.createQueryBuilder('ar')
      .where('ar.church_id = :churchId', { churchId })
      .andWhere('ar.status = :status', { status: AttendanceStatus.PROMPTED_SKIPPED })
      .andWhere('ar.member_id IS NULL')
      .select('DISTINCT ar.phone')
      .getRawMany(),

    // Newly registered (this meeting cycle)
    this.membersRepo.find({
      where: { churchId, registrationStatus: MemberRegistrationStatus.REGISTERED,
               classStatus: ClassStatus.UNASSIGNED },
      order: { createdAt: 'DESC' },
      take: 100,
    }),

    // Registered but not yet assigned to a class
    this.membersRepo.find({
      where: { churchId, classStatus: ClassStatus.UNASSIGNED,
               registrationStatus: Not(MemberRegistrationStatus.PROMPTED_SKIPPED) },
    }),

    // Fully in a class
    this.membersRepo.find({
      where: { churchId, classStatus: ClassStatus.ASSIGNED },
      relations: ['currentGroup'],
    }),
  ]);

  return { unregistered, newRegistered, registeredUnassigned, inClass };
}
```

```typescript
// Session dashboard query
@Query(() => SessionDashboard)
@Roles(Role.SUPER_ADMIN, Role.SERVANT)
async sessionDashboard(
  @Args('sessionId') sessionId: string,
  @ChurchId() churchId: string,
): Promise<SessionDashboard> {
  const counts = await this.attendanceRepo
    .createQueryBuilder('ar')
    .select('ar.status', 'status')
    .addSelect('COUNT(*)', 'count')
    .where('ar.session_id = :sessionId', { sessionId })
    .andWhere('ar.church_id = :churchId', { churchId })
    .groupBy('ar.status')
    .getRawMany();

  const records = await this.attendanceRepo.find({
    where: { sessionId, churchId },
    relations: ['member', 'device'],
    order: { confirmedAt: 'DESC' },
  });

  const flags = records.filter(r => r.isFlagged && !r.flagResolved);

  return { counts, records, flags };
}
```

## 3.8 Grade Utilities (shared package)

These live in `packages/grade-utils/src/index.ts` and are imported by both backend and frontend.

```typescript
// packages/grade-utils/src/index.ts

export const GRADE_LABELS_EN: Record<number, string> = {
  1: 'Kindergarten 1',  2: 'Kindergarten 2',
  3: 'Primary 1',       4: 'Primary 2',       5: 'Primary 3',
  6: 'Primary 4',       7: 'Primary 5',        8: 'Primary 6',
  9: 'Prep 1',         10: 'Prep 2',          11: 'Prep 3',
  12: 'Secondary 1',   13: 'Secondary 2',      14: 'Secondary 3',
  15: 'University Year 1', 16: 'University Year 2',
  17: 'University Year 3', 18: 'University Year 4',
  19: 'University Year 5', 20: 'University Year 6',
  21: 'University Year 7', 22: 'University Year 8',
  99: 'Young Adult',
};

export const GRADE_LABELS_AR: Record<number, string> = {
  1: 'حضانة أولى',          2: 'حضانة ثانية',
  3: 'الأول الابتدائي',      4: 'الثاني الابتدائي',   5: 'الثالث الابتدائي',
  6: 'الرابع الابتدائي',     7: 'الخامس الابتدائي',   8: 'السادس الابتدائي',
  9: 'الأول الإعدادي',      10: 'الثاني الإعدادي',   11: 'الثالث الإعدادي',
  12: 'الأول الثانوي',      13: 'الثاني الثانوي',    14: 'الثالث الثانوي',
  15: 'جامعة - أولى',       16: 'جامعة - ثانية',
  17: 'جامعة - ثالثة',      18: 'جامعة - رابعة',
  19: 'جامعة - خامسة',      20: 'جامعة - سادسة',
  21: 'جامعة - سابعة',      22: 'جامعة - ثامنة',
  99: 'شاب / شابة',
};

export const GRADE_MAX = 22;
export const GRADE_YOUNG_ADULT = 99;

/**
 * Derives a member's current grade from their stored snapshot.
 *
 * Rules:
 * - Young Adult (99) is terminal — always returns 99.
 * - grade_overridden = true → returns grade_value as-is (leader froze it).
 * - Otherwise: grade_value + (currentCycleYear - gradeRefCycle).
 * - If derived > 22 → clamps to 99 (Young Adult).
 * - Returns null if snapshot is incomplete.
 */
export function deriveCurrentGrade(
  gradeValue: number | null,
  gradeRefCycle: number | null,
  currentCycleYear: number,
  gradeOverridden: boolean,
): number | null {
  if (gradeValue === null || gradeRefCycle === null) return null;
  if (gradeValue === GRADE_YOUNG_ADULT) return GRADE_YOUNG_ADULT;
  if (gradeOverridden) return gradeValue;

  const derived = gradeValue + (currentCycleYear - gradeRefCycle);
  return derived > GRADE_MAX ? GRADE_YOUNG_ADULT : derived;
}

export function gradeLabel(grade: number | null, locale: 'en' | 'ar'): string {
  if (grade === null) return locale === 'ar' ? 'غير محدد' : 'Not specified';
  const map = locale === 'ar' ? GRADE_LABELS_AR : GRADE_LABELS_EN;
  return map[grade] ?? (locale === 'ar' ? 'غير محدد' : 'Unknown');
}

/**
 * Full group label — e.g. "Orion · Prep 2 · 2024"
 */
export function groupFullLabel(
  displayName: string,
  formationCycleYear: number,
  cohortGradeSnapshot: number | null,
  locale: 'en' | 'ar',
): string {
  const parts = [displayName];
  if (cohortGradeSnapshot !== null) {
    parts.push(gradeLabel(cohortGradeSnapshot, locale));
  }
  parts.push(String(formationCycleYear));
  return parts.join(' · ');
}
// Examples:
// groupFullLabel('Orion', 2024, 10, 'en')   → "Orion · Prep 2 · 2024"
// groupFullLabel('Storm', 2025, null, 'en') → "Storm · 2025"
// groupFullLabel('Orion', 2024, 10, 'ar')   → "أوريون · الثاني الإعدادي · 2024"
```

## 3.8b Group Name Pool

```typescript
// packages/grade-utils/src/group-names.ts

/**
 * Curated pool of memorable English/Greek/Latin names.
 * Designed for Egyptian youth: short, punchy, cool, easy to say and remember.
 * Subtle natural/cosmic symbolism — no religious connotation.
 *
 * Ordered: system draws from Tier 1 first, then 2, then 3.
 * A typical church will never exhaust Tier 1 (20 names).
 */
export const GROUP_NAME_POOL = {
  tier1: [
    // Greek letters — universally known, team-like, one word
    'Alpha', 'Beta', 'Delta', 'Sigma', 'Omega',
    // Stars / constellations — epic, timeless
    'Orion', 'Nova', 'Atlas', 'Sirius', 'Vega',
    // Natural forces — physical, energetic
    'Storm', 'Ember', 'Blaze', 'Frost', 'Spark',
    // Power words — punchy, crew-like
    'Titan', 'Echo', 'Arc', 'Apex', 'Crux',
  ],
  tier2: [
    'Zeta', 'Theta', 'Lambda', 'Kappa', 'Phi',
    'Lyra', 'Rigel', 'Altair', 'Castor', 'Polaris',
    'Tide', 'Gale', 'Forge', 'Crest', 'Flint',
    'Zenith', 'Cipher', 'Valor', 'Axiom', 'Prime',
  ],
  tier3: [
    'Psi', 'Rho', 'Eta', 'Iota', 'Tau',
    'Deneb', 'Mira', 'Pulsar', 'Quasar', 'Nebula',
    'Aurora', 'Eclipse', 'Solstice', 'Equinox', 'Comet',
    'Surge', 'Drift', 'Nexus', 'Flux', 'Solar',
  ],
};
// Total: 60 names before any recycling. Tier 1 alone covers ~20 active groups.

/**
 * Returns the next available name from the pool that isn't already in use.
 * Pass in the display_name values of all existing active groups for this church.
 *
 * If all 60 are used (extremely unlikely), appends " II" suffix and restarts Tier 1.
 */
export async function nextAvailableGroupName(usedNames: string[]): Promise<string> {
  const all = [
    ...GROUP_NAME_POOL.tier1,
    ...GROUP_NAME_POOL.tier2,
    ...GROUP_NAME_POOL.tier3,
  ];
  const used = new Set(usedNames.map(n => n.toLowerCase()));

  const available = all.find(n => !used.has(n.toLowerCase()));
  if (available) return available;

  // Exhausted — restart Tier 1 with suffix
  for (const name of GROUP_NAME_POOL.tier1) {
    if (!used.has(`${name} II`.toLowerCase())) return `${name} II`;
  }

  return `Group ${Date.now()}`;  // absolute fallback
}
```

## 3.9 Classes Group Generation (revised)

```typescript
// classes/classes.service.ts

async generateGroups(sessionId: string, churchId: string): Promise<ProposedGroupLayout> {
  const church = await this.churchRepo.findOneOrFail({ where: { id: churchId } });
  const currentCycle = church.currentCycleYear;

  // 1. All confirmed/new attendees this session
  const eligibleRecords = await this.attendanceRepo.find({
    where: {
      sessionId, churchId,
      status: In([AttendanceStatus.CONFIRMED, AttendanceStatus.NEW_REGISTERED]),
    },
    relations: ['member'],
  });

  const members = eligibleRecords.map(r => r.member).filter(Boolean);

  // 2. Derive current grade for each member
  const membersWithGrade = members.map(m => ({
    ...m,
    currentGrade: deriveCurrentGrade(
      m.gradeValue, m.gradeRefCycle, currentCycle, m.gradeOverridden
    ),
  }));

  // 3. Load existing active groups with their current members + derived grades
  const existingGroups = await this.classGroupRepo.find({
    where: { churchId, isActive: true },
    relations: ['currentMembers'],
  });

  // 4. Split: in a group vs needs placement
  const inGroup    = membersWithGrade.filter(m => m.classStatus === ClassStatus.ASSIGNED);
  const needsPlace = membersWithGrade.filter(m => m.classStatus === ClassStatus.UNASSIGNED);

  // 5. Build stable proposals — preserve existing groups exactly
  const proposals: ProposedGroup[] = existingGroups.map(g => {
    const presentMembers = inGroup.filter(m =>
      g.currentMembers.some(cm => cm.id === m.id)
    );
    return {
      groupId:             g.id,
      displayName:         g.displayName,
      formationYear:       g.formationCycleYear,
      cohortSnapshot:      g.cohortGradeSnapshot,
      isExisting:          true,
      presentMembers,
      absentMembers:       g.currentMembers.filter(cm =>
                             !presentMembers.some(pm => pm.id === cm.id)
                           ),
      suggestedNewMembers: [],
    };
  });

  // 6. Place unassigned members — friendship-first, then grade proximity
  for (const member of needsPlace) {
    const placement = await this.findBestPlacement(member, proposals, churchId);

    if (placement.groupIndex !== null) {
      proposals[placement.groupIndex].suggestedNewMembers.push({
        member,
        placementReason: placement.reason,
        friendInGroup:   placement.friendName ?? null,
      });
    } else {
      // No suitable existing group — propose a new one
      proposals.push({
        groupId:             null,
        displayName:         null,  // assigned from pool when leader approves
        formationYear:       currentCycle,
        cohortSnapshot:      member.currentGrade,
        isExisting:          false,
        presentMembers:      [],
        absentMembers:       [],
        suggestedNewMembers: [{ member, placementReason: 'NEW_GROUP', friendInGroup: null }],
      });
    }
  }

  return {
    proposals,
    currentCycleYear: currentCycle,
    totalEligible:    members.length,
    needsAssignment:  needsPlace.length,
    generatedAt:      new Date(),
  };
}

/**
 * Finds best group for an unassigned member.
 *
 * Priority:
 *  1. Strongest friendship signal in an existing present group
 *  2. Closest grade proximity (median of group, within ±2 grade levels)
 *  3. null → caller creates a new group proposal
 */
private async findBestPlacement(
  member: MemberWithGrade,
  proposals: ProposedGroup[],
  churchId: string,
): Promise<{ groupIndex: number | null; reason: string; friendName?: string }> {

  // ── Priority 1: Friendship ─────────────────────────────────────────────
  const friendships = await this.friendshipRepo.find({
    where: [
      { memberIdA: member.id, churchId },
      { memberIdB: member.id, churchId },
    ],
    order: { strength: 'DESC' },
  });

  for (const f of friendships) {
    const friendId = f.memberIdA === member.id ? f.memberIdB : f.memberIdA;
    const groupIndex = proposals.findIndex(p =>
      p.isExisting && p.presentMembers.some(pm => pm.id === friendId)
    );
    if (groupIndex !== -1) {
      const friend = proposals[groupIndex].presentMembers.find(pm => pm.id === friendId)!;
      return {
        groupIndex,
        reason: 'FRIENDSHIP',
        friendName: `${friend.firstName} ${friend.lastName}`,
      };
    }
  }

  // ── Priority 2: Grade proximity ────────────────────────────────────────
  if (member.currentGrade !== null && member.currentGrade !== GRADE_YOUNG_ADULT) {
    let bestIndex: number | null = null;
    let bestDelta = Infinity;

    proposals.forEach((p, i) => {
      if (!p.isExisting || p.presentMembers.length === 0) return;
      if (p.presentMembers.length >= 15) return;  // group full

      const grades = p.presentMembers
        .map(m => m.currentGrade)
        .filter((g): g is number => g !== null && g !== GRADE_YOUNG_ADULT);
      if (grades.length === 0) return;

      const sorted = [...grades].sort((a, b) => a - b);
      const median = sorted[Math.floor(sorted.length / 2)];
      const delta  = Math.abs(median - member.currentGrade!);

      if (delta < bestDelta) { bestDelta = delta; bestIndex = i; }
    });

    if (bestIndex !== null && bestDelta <= 2) {
      return { groupIndex: bestIndex, reason: 'GRADE_PROXIMITY' };
    }
  }

  return { groupIndex: null, reason: 'NEW_GROUP' };
}

// ── Publish approved proposals (transactional) ─────────────────────────
async publishGroups(
  classesSessionId: string,
  approvedProposals: ApproveGroupsInput[],
  churchId: string,
  userId: string,
): Promise<ClassesSession> {
  const runner = this.dataSource.createQueryRunner();
  await runner.connect();
  await runner.startTransaction();

  try {
    const church       = await runner.manager.findOneOrFail(Church, { where: { id: churchId } });
    const currentCycle = church.currentCycleYear;
    const usedNames    = (await runner.manager.find(ClassGroup, {
      where: { churchId, isActive: true }, select: ['displayName'],
    })).map(g => g.displayName);

    for (const proposal of approvedProposals) {
      let group: ClassGroup;

      if (proposal.groupId) {
        group = await runner.manager.findOneOrFail(ClassGroup, {
          where: { id: proposal.groupId },
        });
      } else {
        // New group — pick next available name from pool
        const displayName = proposal.overrideName
          ?? await nextAvailableGroupName([...usedNames]);
        usedNames.push(displayName);

        // Cohort snapshot = median grade of the new members being placed
        const grades = proposal.newMemberIds
          .map(id => membersWithGrade.find(m => m.id === id)?.currentGrade)
          .filter((g): g is number => g !== null && g !== GRADE_YOUNG_ADULT)
          .sort((a, b) => a - b);
        const cohortSnapshot = grades.length
          ? grades[Math.floor(grades.length / 2)]
          : null;

        group = runner.manager.create(ClassGroup, {
          id: uuid(), churchId,
          displayName,
          nameIsCustom:        !!proposal.overrideName,
          formationCycleYear:  currentCycle,
          cohortGradeSnapshot: cohortSnapshot,
        });
        await runner.manager.save(group);
      }

      // Assign new members to group + snapshot
      for (const memberId of proposal.newMemberIds) {
        await runner.manager.save(ClassGroupMember, {
          id: uuid(), churchId, groupId: group.id, memberId, joinedAt: new Date(),
        });
        await runner.manager.update(Member, memberId, { classStatus: ClassStatus.ASSIGNED });
        await runner.manager.save(ClassSessionGroup, {
          id: uuid(), churchId, classesSessionId, groupId: group.id, memberId,
          isNewToGroup: true,
        });
      }

      // Snapshot existing members
      for (const memberId of proposal.existingMemberIds) {
        await runner.manager.save(ClassSessionGroup, {
          id: uuid(), churchId, classesSessionId, groupId: group.id, memberId,
          isNewToGroup: false,
        });
      }
    }

    await runner.manager.update(ClassesSession, classesSessionId, {
      status: ClassesSessionStatus.PUBLISHED, publishedAt: new Date(),
    });

    await runner.commitTransaction();

    // Trigger background friendship inference job
    this.friendshipInferenceJob.runForSession(classesSessionId, churchId);

    return this.classesSessionRepo.findOneOrFail({ where: { id: classesSessionId } });
  } catch (err) {
    await runner.rollbackTransaction();
    throw err;
  } finally {
    await runner.release();
  }
}
```

## 3.10 Friendship Inference (background job)

Runs after each classes session is published. Builds `SAME_GROUP_HISTORY` links automatically.

```typescript
// classes/friendship-inference.job.ts
@Injectable()
export class FriendshipInferenceJob {
  async runForSession(classesSessionId: string, churchId: string): Promise<void> {
    const rows = await this.csgRepo.find({
      where: { classesSessionId, churchId },
      select: ['groupId', 'memberId'],
    });

    const byGroup = new Map<string, string[]>();
    for (const row of rows) {
      if (!byGroup.has(row.groupId)) byGroup.set(row.groupId, []);
      byGroup.get(row.groupId)!.push(row.memberId);
    }

    for (const [, memberIds] of byGroup) {
      for (let i = 0; i < memberIds.length; i++) {
        for (let j = i + 1; j < memberIds.length; j++) {
          // Always store smaller ID first to enforce undirected uniqueness
          const [a, b] = [memberIds[i], memberIds[j]].sort();

          const existing = await this.friendshipRepo.findOne({
            where: { churchId, memberIdA: a, memberIdB: b },
          });

          if (existing) {
            if (existing.strength < 3) {
              existing.strength = (existing.strength + 1) as 1 | 2 | 3;
              await this.friendshipRepo.save(existing);
            }
          } else {
            await this.friendshipRepo.save({
              id: uuid(), churchId,
              memberIdA: a, memberIdB: b,
              source: MemberFriendshipSource.SAME_GROUP_HISTORY,
              strength: 1,
            });
          }
        }
      }
    }
  }
}
```

## 3.11 N+1 Prevention with DataLoader

```typescript
// members/members.loader.ts
@Injectable()
export class MembersLoader {
  createLoader(repo: Repository<Member>) {
    return new DataLoader<string, Member>(async (ids) => {
      const members = await repo.findBy({ id: In(ids as string[]) });
      const map = new Map(members.map(m => [m.id, m]));
      return ids.map(id => map.get(id) ?? null);
    });
  }
}

// Usage in resolver:
@ResolveField(() => Member, { nullable: true })
async member(
  @Parent() record: AttendanceRecord,
  @Context() ctx: GqlContext,
): Promise<Member | null> {
  if (!record.memberId) return null;
  return ctx.loaders.members.load(record.memberId);
}
```

## 3.12 Error Handling

All GraphQL errors are returned as standard GraphQL errors with a `code` extension for the frontend to handle programmatically.

```typescript
// common/filters/graphql-exception.filter.ts
@Catch()
export class GraphQLExceptionFilter implements GqlExceptionFilter {
  catch(exception: unknown): GraphQLError {
    if (exception instanceof HttpException) {
      return new GraphQLError(exception.message, {
        extensions: {
          code: this.httpStatusToCode(exception.getStatus()),
          status: exception.getStatus(),
        },
      });
    }
    // Unknown error — log, return generic
    console.error('[GraphQL Unhandled]', exception);
    return new GraphQLError('Internal server error', {
      extensions: { code: 'INTERNAL_ERROR' },
    });
  }

  private httpStatusToCode(status: number): string {
    const map: Record<number, string> = {
      400: 'BAD_REQUEST',
      401: 'UNAUTHENTICATED',
      403: 'FORBIDDEN',
      404: 'NOT_FOUND',
      409: 'CONFLICT',
    };
    return map[status] ?? 'INTERNAL_ERROR';
  }
}
```

## 3.13 Sign-Up Module (register without attending)

A dedicated entry path. A member registers their data with no attendance. Used by first-timers
who want to join classes but cannot attend a meeting, or parents registering a child in advance.

The sign-up link (`/join/[SIGNUP_TOKEN]`) is only active while the session is OPEN and
`signup_enabled = 1`. When location is enabled (3.16), the attendance link also routes
remote users into this same sign-up behavior automatically.

```typescript
// signup/signup.service.ts
@Injectable()
export class SignupService {
  constructor(
    private readonly membersService: MembersService,   // injected — never the repo
    private readonly sessionsService: SessionsService,
    private readonly devicesService: DevicesService,
    private readonly locationService: LocationService,
    @InjectRepository(AttendanceRecord)
    private readonly attendanceRepo: Repository<AttendanceRecord>,
  ) {}

  async signupOnly(input: SignupOnlyInput, churchId: string): Promise<SignupResult> {
    const session = await this.sessionsService.findBySignupToken(input.signupToken, churchId);
    if (!session?.signupEnabled || session.status !== SessionStatus.OPEN) {
      throw new BadRequestException('Sign-up is not currently available');
    }

    let member = await this.membersService.findByPhone(input.phone, churchId);
    if (!member) {
      member = await this.membersService.create({
        churchId, phone: input.phone,
        firstName: input.firstName, lastName: input.lastName,
        gradeValue: input.gradeValue ?? null, gradeRefCycle: input.gradeRefCycle ?? null,
        registrationStatus: MemberRegistrationStatus.REGISTERED,
        classStatus: ClassStatus.UNASSIGNED,
      });
      await this.devicesService.linkToMember(input.deviceToken, member.id, churchId);
    }

    const device = await this.devicesService.findByToken(input.deviceToken, churchId);
    await this.attendanceRepo.save({
      id: uuid(), churchId, sessionId: session.id,
      memberId: member.id, deviceId: device?.id ?? null, phone: member.phone,
      status: AttendanceStatus.SIGNUP_ONLY,
      classesConsent: input.wantsClasses ?? true,
      confirmedAt: new Date(),
    });

    return { member, session };
  }
}
```

```typescript
// signup/signup.resolver.ts
@Public()
@Mutation(() => SignupResult)
async signupOnly(
  @Args('input') input: SignupOnlyInput,
  @ChurchId() churchId: string,
): Promise<SignupResult> {
  return this.signupService.signupOnly(input, churchId);
}
```

## 3.14 Classes-Access Module (servant-only special access)

Servant-initiated. Members cannot self-declare these. Two cases: a member present for classes
but skipping the meeting (`CLASSES_ONLY`), or a member arriving after classes already began
(`CLASSES_JUMP_IN`, with immediate group assignment).

```typescript
// classes-access/classes-access.resolver.ts
@Mutation(() => AttendanceRecord)
@Roles(Role.SUPER_ADMIN, Role.SERVANT)
async markClassesAccess(
  @Args('sessionId') sessionId: string,
  @Args('memberId') memberId: string,
  @Args('jumpIn') jumpIn: boolean,          // true = CLASSES_JUMP_IN, false = CLASSES_ONLY
  @Args('targetGroupId', { nullable: true }) targetGroupId: string | null,
  @ChurchId() churchId: string,
  @CurrentUser() user: User,
): Promise<AttendanceRecord> {
  return this.classesAccessService.mark(
    { sessionId, memberId, jumpIn, targetGroupId }, churchId, user.id
  );
}
```

```typescript
// classes-access/classes-access.service.ts
async mark(input, churchId: string, userId: string): Promise<AttendanceRecord> {
  const status = input.jumpIn
    ? AttendanceStatus.CLASSES_JUMP_IN
    : AttendanceStatus.CLASSES_ONLY;

  const member = await this.membersService.findById(input.memberId, churchId);
  const existing = await this.attendanceRepo.findOne({
    where: { sessionId: input.sessionId, memberId: input.memberId, churchId }
  });

  const record = existing ?? this.attendanceRepo.create({
    id: uuid(), churchId, sessionId: input.sessionId,
    memberId: input.memberId, phone: member.phone,
  });

  record.status         = status;
  record.classesConsent = true;
  record.confirmedAt    = new Date();
  record.markedBy       = userId;
  await this.attendanceRepo.save(record);

  // Jump-in with a target group → assign immediately (capacity-checked in ClassGroupsService)
  if (input.jumpIn && input.targetGroupId) {
    await this.classGroupsService.assignMember(
      input.memberId, input.targetGroupId, churchId, { isJumpIn: true, byUser: userId }
    );
  }

  return record;
}
```

**Who is eligible for class group generation** — the generator pulls every record with
`classes_consent = 1`, regardless of meeting attendance:

```typescript
const eligibleStatuses = [
  AttendanceStatus.CONFIRMED,
  AttendanceStatus.NEW_REGISTERED,
  AttendanceStatus.SIGNUP_ONLY,
  AttendanceStatus.CLASSES_ONLY,
  AttendanceStatus.MANUAL_ENTRY,
  // CLASSES_JUMP_IN is handled by direct assignment, not generation
];

const eligible = await this.attendanceRepo.find({
  where: { sessionId, churchId, status: In(eligibleStatuses), classesConsent: true },
  relations: ['member'],
});
```

## 3.15 Location Module (GPS primary, IP secondary)

A cross-cutting capability called by Attendance and Signup. GPS is authoritative for presence.
IP is a passive secondary signal stored for admin visibility — it never blocks.

```typescript
// location/location.service.ts
@Injectable()
export class LocationService {
  evaluate(
    church: Church,
    gps: { lat: number; lng: number; accuracy: number } | null,
  ): LocationEvaluation {
    // Geofence disabled — allow everything, collect nothing
    if (!church.geofenceEnabled) {
      return { signal: 'NOT_COLLECTED', source: 'NONE',
               distanceM: null, accuracyM: null, allowAttendance: true };
    }

    // PRIMARY: GPS
    if (gps) {
      const dist = haversineMetres(gps.lat, gps.lng, church.geofenceLat!, church.geofenceLng!);
      const radius = church.geofenceRadiusM;

      if (dist <= radius) {
        return { signal: 'TRUSTED', source: 'GPS',
                 distanceM: Math.round(dist), accuracyM: gps.accuracy, allowAttendance: true };
      }
      if (dist <= radius + gps.accuracy) {     // borderline within GPS uncertainty
        return { signal: 'UNKNOWN', source: 'GPS',
                 distanceM: Math.round(dist), accuracyM: gps.accuracy, allowAttendance: true };
      }
      return { signal: 'SUSPICIOUS', source: 'GPS',     // clearly remote → block attendance
               distanceM: Math.round(dist), accuracyM: gps.accuracy, allowAttendance: false };
    }

    // GPS denied/unavailable → allow, tag UNKNOWN (never hard-block on denial)
    return { signal: 'UNKNOWN', source: 'NONE',
             distanceM: null, accuracyM: null, allowAttendance: true };
  }
}
```

```typescript
// location/ip-geolocation.service.ts — local MaxMind GeoLite2, no per-request API call
@Injectable()
export class IpGeolocationService {
  resolve(ip: string, church: Church): IpSignal {
    const geo = this.geoReader.city(ip);
    return {
      ip,
      country: geo?.country?.isoCode ?? null,
      city:    geo?.city?.names?.en ?? null,
      isChurchNetwork: church.churchPublicIp != null && ip === church.churchPublicIp,
    };
  }
}
```

**Decision flow on the attendance link** — if GPS clearly places the person away from the
church, attendance is blocked and they are offered the sign-up path instead (register data,
no attendance). Denied/unavailable location proceeds normally tagged `UNKNOWN`. See 4.4 for the
frontend handling.

**Privacy note:** GPS coordinates are sensitive. They are only collected when
`geofence_enabled = 1`, stored per check-in for audit, and shown only to admins/servants.
Suspicious check-ins flow into the existing flags queue — never auto-rejected, a servant decides.

## 3.16 Group Capacity (class-groups module)

Capacity counts **all active members** (`left_at IS NULL`), not attendance. Absent members
count toward the cap until a servant removes them. Global default lives on `churches`;
per-group override on `class_groups`. Exceeding the cap requires an admin exception with a reason.

```typescript
// class-groups/capacity.utils.ts
export interface CapacityStatus {
  current: number; cap: number; available: number;
  isAtCap: boolean; isOverCap: boolean;
}

export async function getGroupCapacity(
  groupId: string, churchId: string,
  groupRepo: Repository<ClassGroup>,
  memberRepo: Repository<ClassGroupMember>,
  churchRepo: Repository<Church>,
): Promise<CapacityStatus> {
  const [group, church, current] = await Promise.all([
    groupRepo.findOneOrFail({ where: { id: groupId, churchId } }),
    churchRepo.findOneOrFail({ where: { id: churchId } }),
    memberRepo.count({ where: { groupId, churchId, leftAt: IsNull() } }),
  ]);
  const cap = group.capacityOverride ?? church.defaultGroupCapacity;
  return { current, cap, available: cap - current,
           isAtCap: current >= cap, isOverCap: current > cap };
}
```

Enforced at three points: **generation** (won't suggest a full group), **review/draft**
(warns live during edits), and **publish** (hard-stops unless an exception was pre-approved
in the draft, recorded on the `class_group_members` row with the approving admin and reason).

## 3.17 Group Generation & Draft Lifecycle

Two separate modules with distinct responsibilities:

- **`GroupGenerationModule`** produces a proposed layout (reads attendance → friendship-first →
  grade proximity → new group). Detailed algorithm in 3.9.
- **`GroupDraftsModule`** persists that layout as an editable draft and commits it on publish.

The draft is stored in `group_generation_drafts` as JSON so the admin can edit across page
refreshes. Nothing is committed until publish — nothing is locked mid-edit.

```typescript
// group-drafts/group-drafts.service.ts — save an edit (move a member between groups)
async updateDraftMember(
  classesSessionId: string, memberId: string,
  fromGroupIndex: number | null, toGroupIndex: number,
  churchId: string, userId: string,
): Promise<GroupGenerationDraft> {
  const draft = await this.draftRepo.findOneOrFail({
    where: { classesSessionId, churchId, status: DraftStatus.ACTIVE }
  });
  const layout: ProposedGroupLayout = JSON.parse(draft.draftData);

  // Capacity guard on the target group
  const target = layout.proposals[toGroupIndex];
  const totalInTarget =
    target.presentMembers.length + target.absentMembers.length + target.suggestedNewMembers.length;
  const cap = target.capacityOverride ?? layout.defaultGroupCapacity;
  if (totalInTarget >= cap && !target.capacityExceptionApproved) {
    throw new BadRequestException(
      `Group "${target.displayName}" is at capacity. An admin must approve an exception first.`
    );
  }

  // Move
  if (fromGroupIndex !== null) {
    layout.proposals[fromGroupIndex].suggestedNewMembers =
      layout.proposals[fromGroupIndex].suggestedNewMembers.filter(s => s.member.id !== memberId);
  }
  const member = await this.membersService.findById(memberId, churchId);
  layout.proposals[toGroupIndex].suggestedNewMembers.push({
    member, placementReason: 'ADMIN_OVERRIDE', friendInGroup: null,
  });

  draft.draftData = JSON.stringify(layout);
  draft.lastEditedAt = new Date();
  draft.lastEditedBy = userId;
  return this.draftRepo.save(draft);
}

// Restore draft on page load (survives refresh)
async getDraft(classesSessionId: string, churchId: string): Promise<GroupGenerationDraft | null> {
  return this.draftRepo.findOne({
    where: { classesSessionId, churchId, status: DraftStatus.ACTIVE }
  });
}
```

**Draft lifecycle:** `generateGroups` upserts the draft (overwriting any existing for that
classes session) → admin edits via `updateDraftMember` / `addMemberToDraft` /
`removeMemberFromDraft` / `setDraftCapacityException` / `renameDraftGroup` → `publishGroups`
commits in a transaction and sets `draft.status = PUBLISHED`. Page refresh calls `getDraft`
and restores exactly.

## 3.18 Module & Mutation Ownership (complete)

| Module | Public mutations | Auth-required (servant/admin) |
|---|---|---|
| `AuthModule` | — | login, logout (REST), `me` |
| `ChurchesModule` | — | `church`, `updateChurchConfig` (cycle year, geofence, capacity) |
| `UsersModule` | — | `users`, `createUser`, `updateUser`, `deactivateUser` |
| `MembersModule` | — | `members`, `member`, `createMember`, `updateMember`, `membersByStatus`, `correctGrade` |
| `DevicesModule` | `relinkDevice` | `listDevices`, `unlinkDevice`, `deviceHistory` |
| `FriendshipsModule` | — | `memberFriendships`, `addFriendship`, `removeFriendship` |
| `SessionsModule` | — | `createSession`, `openSession`, `closeSession`, `enableSignup`, `disableSignup` |
| `AttendanceModule` | `recordAttendanceOpen`, `confirmCheckin`, `registerAndCheckin`, `skipAndCheckin` | `sessionDashboard`, `manualAddAttendance`, `resolveFlag` |
| `SignupModule` | `signupOnly` | — |
| `ClassesAccessModule` | — | `markClassesAccess` (jump-in / classes-only) |
| `LocationModule` | (service only — called by Attendance & Signup) | `attendanceLocationHistory` |
| `ClassGroupsModule` | — | `classGroups`, `createGroup`, `renameGroup`, `setGroupCapacity`, `assignMember`, `removeMember` |
| `ClassesSessionsModule` | — | `classesSessions`, `createClassesSession`, `classesSessionHistory` |
| `GroupGenerationModule` | — | `generateGroups` |
| `GroupDraftsModule` | — | `getGroupDraft`, `updateDraftMember`, `addMemberToDraft`, `removeMemberFromDraft`, `setDraftCapacityException`, `renameDraftGroup`, `discardDraft`, `publishGroups` |

Note: `publishGroups` lives in `GroupDraftsModule` (consumes a draft + commits), not in
`GroupGenerationModule` (only produces layouts).

# PART 4 — FRONTEND: Next.js

## 4.1 Monorepo Structure

```
apps/
  checkin/                      ← checkin.yourdomain.com
    src/
      app/
        [locale]/               ← next-intl locale routing
          layout.tsx
          page.tsx              ← redirects to /s/[token] or idle
          s/
            [token]/
              page.tsx          ← main check-in page (server component shell)
              loading.tsx
          join/
            [signupToken]/
              page.tsx          ← sign-up only page (register without attending)
      components/
        checkin/
          CheckinShell.tsx      ← client component, owns all flow state
          screens/
            LoadingScreen.tsx
            SessionClosedScreen.tsx
            IdleScreen.tsx
            ConfirmScreen.tsx
            NewVisitorScreen.tsx
            WrongDeviceScreen.tsx
            RelinkScreen.tsx
            RemoteBlockedScreen.tsx     ← GPS placed user away from church
            SignupOnlyScreen.tsx        ← register without attendance
            SuccessScreen.tsx
          keypad/
            Keypad.tsx
            PhoneDisplay.tsx
          shared/
            StatusBadge.tsx
            MemberCard.tsx
      lib/
        device-id.ts            ← layered device ID logic
        graphql/
          client.ts             ← Apollo client setup
          mutations/
            attendance.ts
            devices.ts
            members.ts
          queries/
            session.ts
      hooks/
        useCheckinFlow.ts       ← all state machine logic
        useDeviceId.ts
      i18n/
        messages/
          en.json
          ar.json
        config.ts

  admin/                        ← admin.yourdomain.com
    src/
      app/
        [locale]/
          layout.tsx
          login/
            page.tsx
          dashboard/
            page.tsx
          members/
            page.tsx
            [id]/
              page.tsx
          sessions/
            page.tsx
            [id]/
              page.tsx
          classes/
            page.tsx
            [sessionId]/
              page.tsx
          devices/
            page.tsx
      components/
        admin/
          layout/
            Sidebar.tsx
            TopBar.tsx
          sessions/
            SessionCard.tsx
            SessionDashboard.tsx
            AttendanceLogTable.tsx
            GhostOpensList.tsx
            FlagsQueue.tsx
          members/
            MemberTable.tsx
            MemberStatusPipeline.tsx
            MemberDetailDrawer.tsx
          classes/
            GroupGeneratorPanel.tsx
            ProposedGroupsReview.tsx
            ClassGroupCard.tsx
          devices/
            DeviceRegistryTable.tsx
        shared/
          DataTable.tsx
          Badge.tsx
          Modal.tsx
          LanguageToggle.tsx
      lib/
        graphql/
          client.ts             ← separate Apollo client (with credentials)
          mutations/
          queries/
        auth.ts                 ← session management helpers
      hooks/
        useSession.ts           ← current admin session
        usePoll.ts              ← live dashboard polling
      i18n/                     ← shared with checkin or duplicated

packages/
  ui/                           ← shared design tokens, base components
  graphql-types/                ← generated TypeScript types from schema
  device-id/                    ← shared device ID logic (used by both apps)
```

## 4.2 Device ID — Client Implementation

This is the most critical piece of client logic. It must run before anything else on the check-in page.

```typescript
// packages/device-id/src/index.ts
// Used by the checkin app — runs client-side only

const DID_KEY = '__ym_device_id__';
const DID_COOKIE = 'ym_did';
const DID_IDB_STORE = 'ym_device';
const DID_IDB_DB = 'church_mgmt';

function generateDeviceId(): string {
  const fp = [
    navigator.language,
    `${screen.width}x${screen.height}`,
    screen.colorDepth,
    new Date().getTimezoneOffset(),
    navigator.hardwareConcurrency ?? 0,
  ].join('|');

  const hash = btoa(unescape(encodeURIComponent(fp)))
    .replace(/=/g, '').slice(0, 12);
  const rand = crypto.getRandomValues(new Uint8Array(6))
    .reduce((acc, b) => acc + b.toString(16).padStart(2, '0'), '');
  const ts = Date.now().toString(36).slice(-6);

  return `ym_${ts}_${rand}_${hash}`;
}

function getCookieDid(): string | null {
  const m = document.cookie.match(new RegExp(`(?:^|; )${DID_COOKIE}=([^;]+)`));
  return m ? m[1] : null;
}

function setCookieDid(did: string): void {
  const maxAge = 5 * 365 * 24 * 3600; // 5 years
  document.cookie = `${DID_COOKIE}=${did};max-age=${maxAge};path=/;SameSite=Lax`;
}

async function getIdbDid(): Promise<string | null> {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DID_IDB_DB, 1);
      req.onupgradeneeded = (e) => {
        (e.target as IDBOpenDBRequest).result
          .createObjectStore(DID_IDB_STORE, { keyPath: 'k' });
      };
      req.onsuccess = (e) => {
        const db = (e.target as IDBOpenDBRequest).result;
        const tx = db.transaction(DID_IDB_STORE, 'readonly');
        const get = tx.objectStore(DID_IDB_STORE).get(DID_KEY);
        get.onsuccess = () => resolve(get.result?.v ?? null);
        get.onerror = () => resolve(null);
      };
      req.onerror = () => resolve(null);
    } catch { resolve(null); }
  });
}

async function setIdbDid(did: string): Promise<void> {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DID_IDB_DB, 1);
      req.onsuccess = (e) => {
        const db = (e.target as IDBOpenDBRequest).result;
        const tx = db.transaction(DID_IDB_STORE, 'readwrite');
        tx.objectStore(DID_IDB_STORE).put({ k: DID_KEY, v: did });
        tx.oncomplete = () => resolve();
      };
      req.onerror = () => resolve();
    } catch { resolve(); }
  });
}

export async function getDeviceId(): Promise<string> {
  // Try all three layers in order of reliability
  let did: string | null = null;

  try { did = localStorage.getItem(DID_KEY); } catch {}
  if (!did) did = getCookieDid();
  if (!did) did = await getIdbDid();
  if (!did) did = generateDeviceId();

  // Re-hydrate all layers (in case some were cleared)
  try { localStorage.setItem(DID_KEY, did); } catch {}
  setCookieDid(did);
  await setIdbDid(did);

  return did;
}
```

## 4.3 Apollo Client Setup

```typescript
// apps/checkin/src/lib/graphql/client.ts
import { ApolloClient, InMemoryCache, createHttpLink } from '@apollo/client';

// Checkin app — no credentials needed (public mutations)
export const checkinClient = new ApolloClient({
  link: createHttpLink({
    uri: process.env.NEXT_PUBLIC_API_URL + '/graphql',
  }),
  cache: new InMemoryCache(),
  defaultOptions: {
    mutate: { errorPolicy: 'all' },
  },
});

// apps/admin/src/lib/graphql/client.ts
// Admin app — must send session cookie
export const adminClient = new ApolloClient({
  link: createHttpLink({
    uri: process.env.NEXT_PUBLIC_API_URL + '/graphql',
    credentials: 'include', // send httpOnly session cookie
  }),
  cache: new InMemoryCache(),
});
```

## 4.4 Check-In Flow — State Machine

All check-in UI state lives in `useCheckinFlow`. Screens are pure display components.

```typescript
// apps/checkin/src/hooks/useCheckinFlow.ts
'use client';

import { useState, useEffect, useCallback } from 'react';
import { useMutation } from '@apollo/client';
import { getDeviceId } from '@church/device-id';
import {
  RECORD_OPEN, CONFIRM_CHECKIN,
  REGISTER_CHECKIN, SKIP_CHECKIN, RELINK_DEVICE,
} from '../lib/graphql/mutations/attendance';

export type CheckinScreen =
  | 'LOADING'
  | 'SESSION_CLOSED'
  | 'IDLE'
  | 'CONFIRM'
  | 'NEW_VISITOR'
  | 'WRONG_DEVICE'
  | 'RELINK'
  | 'REMOTE_BLOCKED'   // GPS placed user away from church — offer sign-up instead
  | 'SIGNUP_ONLY'      // register data without attendance
  | 'SUCCESS';

// Optional GPS reading captured before calling recordAttendanceOpen.
// Requested non-blocking; denial/unavailability is fine (resolves to null).
async function captureGps(): Promise<{ lat: number; lng: number; accuracy: number } | null> {
  if (!navigator.geolocation) return null;
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy }),
      () => resolve(null),                       // denied/unavailable → null, never blocks
      { timeout: 5000, maximumAge: 30000 }
    );
  });
}

export interface CheckinFlowState {
  screen: CheckinScreen;
  deviceId: string | null;
  resolvedMember: Member | null;
  linkedMember: Member | null;   // who the device is currently linked to
  currentPhone: string;
  relinkPhone: string;
  successData: SuccessData | null;
  error: string | null;
}

export function useCheckinFlow(sessionToken: string) {
  const [state, setState] = useState<CheckinFlowState>({
    screen: 'LOADING',
    deviceId: null,
    resolvedMember: null,
    linkedMember: null,
    currentPhone: '',
    relinkPhone: '',
    successData: null,
    error: null,
  });

  const [recordOpen]      = useMutation(RECORD_OPEN);
  const [confirmCheckin]  = useMutation(CONFIRM_CHECKIN);
  const [registerCheckin] = useMutation(REGISTER_CHECKIN);
  const [skipCheckin]     = useMutation(SKIP_CHECKIN);
  const [relinkDevice]    = useMutation(RELINK_DEVICE);

  // ── BOOT ──────────────────────────────────────────────
  useEffect(() => {
    boot();
  }, [sessionToken]);

  const boot = useCallback(async () => {
    const did = await getDeviceId();
    setState(s => ({ ...s, deviceId: did }));

    // Capture GPS if the user grants it (non-blocking). Backend decides what to do.
    const gps = await captureGps();

    const { data, errors } = await recordOpen({
      variables: {
        input: {
          sessionToken,
          deviceToken: did,
          userAgent: navigator.userAgent,
          gps,                       // may be null — backend treats as UNKNOWN
        },
      },
    });

    if (errors || !data?.recordAttendanceOpen) {
      setState(s => ({ ...s, screen: 'SESSION_CLOSED' }));
      return;
    }

    const { sessionStatus, member, allowAttendance } = data.recordAttendanceOpen;

    if (sessionStatus !== 'OPEN') {
      setState(s => ({ ...s, screen: 'SESSION_CLOSED' }));
      return;
    }

    // Location said the person is clearly NOT at church → block attendance,
    // offer the sign-up path instead (register/update data only).
    if (allowAttendance === false) {
      setState(s => ({ ...s, screen: 'REMOTE_BLOCKED', resolvedMember: member ?? null }));
      return;
    }

    if (member) {
      setState(s => ({ ...s, screen: 'CONFIRM', resolvedMember: member, linkedMember: member }));
    } else {
      setState(s => ({ ...s, screen: 'IDLE' }));
    }
  }, [sessionToken]);

  // ── PHONE ENTRY ───────────────────────────────────────
  const appendDigit = (d: string) =>
    setState(s => ({
      ...s,
      currentPhone: s.currentPhone.length < 11 ? s.currentPhone + d : s.currentPhone,
      error: null,
    }));

  const deleteDigit = () =>
    setState(s => ({ ...s, currentPhone: s.currentPhone.slice(0, -1), error: null }));

  // Called when user taps "Check in →" after entering phone
  const lookupPhone = useCallback(async () => {
    const phone = state.currentPhone;
    if (phone.length < 7) return;

    // Query member by phone via GraphQL
    // (A lightweight public query — returns null if not found)
    // This is handled server-side: if phone exists, return member data
    const { data } = await recordOpen({
      variables: {
        input: { sessionToken, deviceToken: state.deviceId!, phone },
      },
    });

    const { member, device } = data?.recordAttendanceOpen ?? {};
    const linkedMember = device?.member ?? null;

    if (member) {
      if (!linkedMember || linkedMember.id === member.id) {
        // Device not linked, or linked to same person — confirm screen
        setState(s => ({ ...s, screen: 'CONFIRM', resolvedMember: member, linkedMember }));
      } else {
        // Device linked to someone else — safety gate
        setState(s => ({ ...s, screen: 'WRONG_DEVICE', resolvedMember: member, linkedMember }));
      }
    } else {
      // New visitor
      setState(s => ({ ...s, screen: 'NEW_VISITOR' }));
    }
  }, [state.currentPhone, state.deviceId, sessionToken]);

  // ── CONFIRM ───────────────────────────────────────────
  const confirm = useCallback(async () => {
    const { data } = await confirmCheckin({
      variables: { input: { sessionToken, deviceToken: state.deviceId! } },
    });
    if (data?.confirmCheckin) {
      showSuccess({
        icon: '✓',
        title: `See you inside, ${state.resolvedMember!.firstName}!`,
        badgeKey: 'badge.confirmed',
        details: [
          `confirmedAt:${data.confirmCheckin.confirmedAt}`,
          state.resolvedMember?.currentGroup?.name ?? null,
        ],
      });
    }
  }, [state]);

  // ── REGISTER ──────────────────────────────────────────
  const register = useCallback(async (
    firstName: string, lastName: string,
    gradeValue?: number, gradeRefCycle?: number
  ) => {
    const { data, errors } = await registerCheckin({
      variables: {
        input: {
          sessionToken,
          deviceToken: state.deviceId!,
          phone: state.currentPhone,
          firstName, lastName, gradeValue, gradeRefCycle,
        },
      },
    });

    if (errors?.[0]?.extensions?.code === 'CONFLICT') {
      setState(s => ({ ...s, error: 'error.phoneAlreadyRegistered' }));
      return;
    }

    if (data?.registerAndCheckin) {
      showSuccess({
        icon: '🎉',
        title: firstName,
        badgeKey: 'badge.newRegistered',
        details: [],
      });
    }
  }, [state]);

  // ── SKIP ──────────────────────────────────────────────
  const skip = useCallback(async () => {
    await skipCheckin({
      variables: { input: { sessionToken, deviceToken: state.deviceId! } },
    });
    showSuccess({
      icon: '✓',
      title: null,
      badgeKey: 'badge.skipped',
      details: [],
    });
  }, [state]);

  // ── RELINK ────────────────────────────────────────────
  const appendRelinkDigit = (d: string) =>
    setState(s => ({ ...s, relinkPhone: s.relinkPhone.length < 11 ? s.relinkPhone + d : s.relinkPhone }));

  const deleteRelinkDigit = () =>
    setState(s => ({ ...s, relinkPhone: s.relinkPhone.slice(0, -1) }));

  const submitRelink = useCallback(async () => {
    const { data, errors } = await relinkDevice({
      variables: { input: { deviceToken: state.deviceId!, phone: state.relinkPhone } },
    });

    if (errors?.[0]?.extensions?.code === 'NOT_FOUND') {
      setState(s => ({ ...s, error: 'error.phoneNotFound' }));
      return;
    }

    // After relink, show confirm screen with newly linked member
    const member = data?.relinkDevice?.member;
    setState(s => ({
      ...s,
      screen: 'CONFIRM',
      resolvedMember: member,
      linkedMember: member,
    }));
  }, [state]);

  // ── SUCCESS + RESET ───────────────────────────────────
  const showSuccess = (data: SuccessData) => {
    setState(s => ({ ...s, screen: 'SUCCESS', successData: data }));
    setTimeout(resetFlow, 4000);
  };

  const resetFlow = () => {
    setState(s => ({
      ...s,
      screen: s.linkedMember ? 'CONFIRM' : 'IDLE',
      resolvedMember: s.linkedMember,
      currentPhone: '',
      relinkPhone: '',
      successData: null,
      error: null,
    }));
  };

  return {
    state,
    actions: {
      appendDigit, deleteDigit, lookupPhone,
      confirm, register, skip,
      appendRelinkDigit, deleteRelinkDigit, submitRelink,
      notMe: () => {
        if (state.linkedMember) {
          setState(s => ({ ...s, screen: 'WRONG_DEVICE' }));
        } else {
          setState(s => ({ ...s, screen: 'IDLE', currentPhone: '' }));
        }
      },
      goToRelink: () => setState(s => ({ ...s, screen: 'RELINK', relinkPhone: '' })),
      checkInLinkedPerson: () => setState(s => ({ ...s, resolvedMember: s.linkedMember })),
    },
  };
}
```

## 4.5 Check-In Page — Server + Client Shell

```typescript
// apps/checkin/src/app/[locale]/s/[token]/page.tsx
// Server component — validates session token exists (lightweight check)
// Full validation and ghost recording happens client-side via mutation

import { CheckinShell } from '@/components/checkin/CheckinShell';
import { getTranslations } from 'next-intl/server';

interface Props {
  params: { token: string; locale: string };
}

export default async function CheckinPage({ params }: Props) {
  const t = await getTranslations({ locale: params.locale });

  return (
    <main>
      <CheckinShell
        sessionToken={params.token}
        locale={params.locale}
      />
    </main>
  );
}

export const metadata = {
  title: 'Youth Meeting — Check In',
  // Prevent indexing of check-in pages
  robots: { index: false, follow: false },
};
```

```typescript
// apps/checkin/src/components/checkin/CheckinShell.tsx
'use client';

import { useCheckinFlow } from '@/hooks/useCheckinFlow';
import { useTranslations } from 'next-intl';
import { LoadingScreen }      from './screens/LoadingScreen';
import { IdleScreen }         from './screens/IdleScreen';
import { ConfirmScreen }      from './screens/ConfirmScreen';
import { NewVisitorScreen }   from './screens/NewVisitorScreen';
import { WrongDeviceScreen }  from './screens/WrongDeviceScreen';
import { RelinkScreen }       from './screens/RelinkScreen';
import { SuccessScreen }      from './screens/SuccessScreen';
import { SessionClosedScreen } from './screens/SessionClosedScreen';

interface Props {
  sessionToken: string;
  locale: string;
}

export function CheckinShell({ sessionToken, locale }: Props) {
  const t = useTranslations('checkin');
  const { state, actions } = useCheckinFlow(sessionToken);
  const isRtl = locale === 'ar';

  return (
    <div
      className="checkin-root"
      dir={isRtl ? 'rtl' : 'ltr'}
      lang={locale}
    >
      {state.screen === 'LOADING'         && <LoadingScreen />}
      {state.screen === 'SESSION_CLOSED'  && <SessionClosedScreen />}
      {state.screen === 'IDLE'            && (
        <IdleScreen
          phone={state.currentPhone}
          onDigit={actions.appendDigit}
          onDelete={actions.deleteDigit}
          onSubmit={actions.lookupPhone}
          error={state.error ? t(state.error) : null}
        />
      )}
      {state.screen === 'CONFIRM'         && (
        <ConfirmScreen
          member={state.resolvedMember!}
          onConfirm={actions.confirm}
          onNotMe={actions.notMe}
        />
      )}
      {state.screen === 'NEW_VISITOR'     && (
        <NewVisitorScreen
          phone={state.currentPhone}
          onRegister={actions.register}
          onSkip={actions.skip}
          error={state.error ? t(state.error) : null}
        />
      )}
      {state.screen === 'WRONG_DEVICE'    && (
        <WrongDeviceScreen
          linkedMember={state.linkedMember!}
          onCheckInLinked={actions.checkInLinkedPerson}
          onGoToRelink={actions.goToRelink}
          onBack={() => actions.notMe()}
        />
      )}
      {state.screen === 'RELINK'          && (
        <RelinkScreen
          phone={state.relinkPhone}
          onDigit={actions.appendRelinkDigit}
          onDelete={actions.deleteRelinkDigit}
          onSubmit={actions.submitRelink}
          error={state.error ? t(state.error) : null}
        />
      )}
      {state.screen === 'REMOTE_BLOCKED'  && (
        <RemoteBlockedScreen
          member={state.resolvedMember}
          onSignup={actions.goToSignup}   // offer register-only path
          onClose={() => { /* show "see you at church" message */ }}
        />
      )}
      {state.screen === 'SIGNUP_ONLY'     && (
        <SignupOnlyScreen
          phone={state.currentPhone}
          onSubmit={actions.submitSignup}
          error={state.error ? t(state.error) : null}
        />
      )}
      {state.screen === 'SUCCESS'         && (
        <SuccessScreen data={state.successData!} />
      )}
    </div>
  );
}
```

The `REMOTE_BLOCKED` screen is shown when GPS clearly places the person away from the
church. It explains they're not at the church and offers the sign-up path so they can still
register or update their info. The `SIGNUP_ONLY` screen is the same minimal form as the new
visitor flow, but submitting calls `signupOnly` (no attendance recorded). The dedicated
sign-up link (`/join/[token]`) routes straight here, bypassing the attendance flow entirely.

## 4.6 i18n Setup

```typescript
// apps/checkin/src/i18n/config.ts
import { getRequestConfig } from 'next-intl/server';

export default getRequestConfig(async ({ locale }) => ({
  messages: (await import(`./messages/${locale}.json`)).default,
}));
```

```json
// apps/checkin/src/i18n/messages/en.json
{
  "checkin": {
    "title": "Youth Meeting",
    "subtitle": "Enter your phone number to check in",
    "phoneLabel": "Phone number",
    "phoneHint": "Use the keypad below",
    "phoneHintDigits": "{count} digit entered — keep going",
    "phoneHintReady": "Tap Check in →",
    "btnCheckin": "Check in →",
    "welcomeBack": "Welcome back 👋",
    "isThisYou": "Is this you?",
    "lastAttended": "Last attended",
    "classGroup": "Class group",
    "deviceLinked": "Device linked",
    "btnConfirm": "✓  That's me — I'm here",
    "notMe": "Not me — use a different number",
    "firstTime": "First time here?",
    "quickSignup": "Quick sign-up — 30 seconds",
    "firstName": "First name",
    "lastName": "Last name",
    "schoolYear": "School year",
    "optional": "optional",
    "required": "required",
    "btnSaveCheckin": "Save & Check in →",
    "skipHint": "Not ready to fill this in yet? You can still check in.",
    "btnSkip": "Skip for now — just check me in",
    "deviceAlreadyLinked": "This device is already linked",
    "deviceLinkedWarning": "This device is saved to the account below. Entering a different number won't change that — a leader needs to approve re-linking.",
    "currentlyLinkedTo": "Currently linked to",
    "btnCheckInLinked": "Check in {name} (the linked person)",
    "btnRelink": "This is my new phone — re-link my account",
    "relinkTitle": "Link your account to this device",
    "relinkSub": "Enter your registered phone number to verify your identity.",
    "relinkWarning": "Only link a device that belongs to you.",
    "btnVerifyRelink": "Verify & re-link →",
    "seeYouInside": "See you inside, {name}!",
    "checkedIn": "You're all checked in.",
    "welcomeName": "Welcome, {name}!",
    "registeredCheckedIn": "You're registered and checked in.",
    "checkedInAnon": "Checked in!",
    "fillInfoLater": "You can fill in your info anytime.",
    "resetsIn": "Screen resets in 4 seconds…",
    "sessionClosed": "Check-in is not open",
    "sessionClosedSub": "The leader hasn't opened this session yet, or it has already ended.",
    "badge": {
      "confirmed": "Returning member",
      "newRegistered": "Newly registered",
      "skipped": "Prompted — skipped sign-up",
      "deviceLinked": "Device linked"
    },
    "error": {
      "phoneAlreadyRegistered": "This phone number is already registered. Try checking in with your number.",
      "phoneNotFound": "No account found with that phone number.",
      "sessionNotOpen": "This check-in session is not currently open."
    }
  }
}
```

```json
// apps/checkin/src/i18n/messages/ar.json
{
  "checkin": {
    "title": "اجتماع الشباب",
    "subtitle": "أدخل رقم هاتفك لتسجيل الحضور",
    "phoneLabel": "رقم الهاتف",
    "phoneHint": "استخدم لوحة الأرقام أدناه",
    "phoneHintDigits": "تم إدخال {count} رقم — استمر",
    "phoneHintReady": "اضغط تسجيل الحضور ←",
    "btnCheckin": "تسجيل الحضور ←",
    "welcomeBack": "أهلاً بعودتك 👋",
    "isThisYou": "هل هذا أنت؟",
    "lastAttended": "آخر حضور",
    "classGroup": "مجموعة الفصل",
    "deviceLinked": "الجهاز مرتبط",
    "btnConfirm": "✓  نعم، أنا هنا",
    "notMe": "هذا ليس أنا — استخدم رقماً آخر",
    "firstTime": "المرة الأولى؟",
    "quickSignup": "تسجيل سريع — ٣٠ ثانية",
    "firstName": "الاسم الأول",
    "lastName": "اسم العائلة",
    "schoolYear": "السنة الدراسية",
    "optional": "اختياري",
    "required": "مطلوب",
    "btnSaveCheckin": "حفظ وتسجيل الحضور ←",
    "skipHint": "غير مستعد لملء البيانات الآن؟ يمكنك تسجيل الحضور بدونها.",
    "btnSkip": "تخطي الآن — سجّل حضوري فقط",
    "deviceAlreadyLinked": "هذا الجهاز مرتبط بالفعل",
    "deviceLinkedWarning": "هذا الجهاز مرتبط بالحساب أدناه. إدخال رقم مختلف لن يغير ذلك.",
    "currentlyLinkedTo": "مرتبط حالياً بـ",
    "btnCheckInLinked": "سجّل حضور {name} (صاحب الجهاز)",
    "btnRelink": "هذا هاتفي الجديد — أعد ربط حسابي",
    "relinkTitle": "اربط حسابك بهذا الجهاز",
    "relinkSub": "أدخل رقم هاتفك المسجّل للتحقق من هويتك.",
    "relinkWarning": "اربط فقط الجهاز الخاص بك.",
    "btnVerifyRelink": "تحقق وأعد الربط ←",
    "seeYouInside": "أراك بالداخل يا {name}!",
    "checkedIn": "تم تسجيل حضورك.",
    "welcomeName": "أهلاً بك يا {name}!",
    "registeredCheckedIn": "تم التسجيل وتسجيل الحضور.",
    "checkedInAnon": "تم تسجيل الحضور!",
    "fillInfoLater": "يمكنك ملء بياناتك في أي وقت.",
    "resetsIn": "تعود الشاشة خلال ٤ ثوانٍ…",
    "sessionClosed": "تسجيل الحضور غير مفتوح",
    "sessionClosedSub": "لم يفتح المسؤول هذه الجلسة بعد، أو انتهت بالفعل.",
    "badge": {
      "confirmed": "عضو معروف",
      "newRegistered": "مسجّل جديد",
      "skipped": "تخطى التسجيل",
      "deviceLinked": "الجهاز مرتبط"
    },
    "error": {
      "phoneAlreadyRegistered": "هذا الرقم مسجّل بالفعل. حاول تسجيل الحضور برقمك.",
      "phoneNotFound": "لا يوجد حساب بهذا الرقم.",
      "sessionNotOpen": "جلسة تسجيل الحضور غير مفتوحة حالياً."
    }
  }
}
```

```typescript
// Locale middleware — next.config.ts + middleware.ts
// middleware.ts
import createMiddleware from 'next-intl/middleware';

export default createMiddleware({
  locales: ['en', 'ar'],
  defaultLocale: 'ar',      // Arabic is default for this church
  localeDetection: true,    // Detect from Accept-Language header
});

export const config = {
  matcher: ['/((?!api|_next|.*\\..*).*)'],
};
```

## 4.7 Admin Panel — Session Dashboard

```typescript
// apps/admin/src/app/[locale]/sessions/[id]/page.tsx
import { Suspense } from 'react';
import { SessionDashboard } from '@/components/admin/sessions/SessionDashboard';

export default function SessionPage({ params }: { params: { id: string } }) {
  return (
    <Suspense fallback={<div>Loading session…</div>}>
      <SessionDashboard sessionId={params.id} />
    </Suspense>
  );
}
```

```typescript
// apps/admin/src/components/admin/sessions/SessionDashboard.tsx
'use client';

import { useQuery } from '@apollo/client';
import { usePoll } from '@/hooks/usePoll';
import { GET_SESSION_DASHBOARD } from '@/lib/graphql/queries/sessions';
import { AttendanceLogTable } from './AttendanceLogTable';
import { GhostOpensList } from './GhostOpensList';
import { FlagsQueue } from './FlagsQueue';
import { useTranslations } from 'next-intl';

export function SessionDashboard({ sessionId }: { sessionId: string }) {
  const t = useTranslations('admin.session');

  const { data, refetch } = useQuery(GET_SESSION_DASHBOARD, {
    variables: { sessionId },
    fetchPolicy: 'cache-and-network',
  });

  // Poll every 15 seconds while session is OPEN — live attendance view
  usePoll(() => {
    if (data?.sessionDashboard?.session?.status === 'OPEN') refetch();
  }, 15000);

  const dashboard = data?.sessionDashboard;
  if (!dashboard) return null;

  const { session, counts, records, flags } = dashboard;

  return (
    <div className="session-dashboard">
      {/* Status bar + open/close controls */}
      <div className="session-header">
        <h1>{session.title ?? t('defaultTitle')}</h1>
        <SessionStatusControl session={session} onStatusChange={refetch} />
      </div>

      {/* Stat cards */}
      <div className="stats-grid">
        <StatCard label={t('stats.total')}    value={records.length}                          color="neutral" />
        <StatCard label={t('stats.confirmed')} value={counts.CONFIRMED ?? 0}                  color="green"   />
        <StatCard label={t('stats.new')}       value={counts.NEW_REGISTERED ?? 0}             color="blue"    />
        <StatCard label={t('stats.skipped')}   value={counts.PROMPTED_SKIPPED ?? 0}           color="amber"   />
        <StatCard label={t('stats.opened')}    value={counts.OPENED_NOT_CONFIRMED ?? 0}       color="purple"  />
        <StatCard label={t('stats.flagged')}   value={flags.length}                           color="red"     />
      </div>

      {/* Tabbed content */}
      <Tabs>
        <Tab label={t('tabs.checkins')}>
          <AttendanceLogTable records={records} onRefetch={refetch} />
        </Tab>
        <Tab label={t('tabs.opened')}>
          <GhostOpensList records={records.filter(r => r.status === 'OPENED_NOT_CONFIRMED')} />
        </Tab>
        <Tab label={t('tabs.flags')}>
          <FlagsQueue flags={flags} onResolve={refetch} />
        </Tab>
      </Tabs>
    </div>
  );
}
```

## 4.8 Admin Panel — Member Status Pipeline

```typescript
// apps/admin/src/components/admin/members/MemberStatusPipeline.tsx
// The four-state view: not registered → new → unassigned → in class

'use client';

import { useQuery } from '@apollo/client';
import { MEMBERS_BY_STATUS } from '@/lib/graphql/queries/members';
import { useTranslations } from 'next-intl';

export function MemberStatusPipeline() {
  const t = useTranslations('admin.members.pipeline');
  const { data } = useQuery(MEMBERS_BY_STATUS);

  const pipeline = data?.membersByRegistrationStatus;
  if (!pipeline) return null;

  return (
    <div className="pipeline-grid">
      <PipelineColumn
        title={t('notRegistered')}
        subtitle={t('notRegisteredSub')}
        color="gray"
        count={pipeline.unregistered.length}
        items={pipeline.unregistered.map(r => ({
          label: r.phone,
          sub: t('openedNotFilled'),
        }))}
      />
      <PipelineColumn
        title={t('newlyRegistered')}
        subtitle={t('newlyRegisteredSub')}
        color="blue"
        count={pipeline.newRegistered.length}
        items={pipeline.newRegistered.map(m => ({
          label: `${m.firstName} ${m.lastName}`,
          sub: m.currentGradeLabel ?? t('noYear'),
        }))}
        action={{ label: t('assignToClass'), href: '/classes/assign' }}
      />
      <PipelineColumn
        title={t('registeredUnassigned')}
        subtitle={t('registeredUnassignedSub')}
        color="amber"
        count={pipeline.registeredUnassigned.length}
        items={pipeline.registeredUnassigned.map(m => ({
          label: `${m.firstName} ${m.lastName}`,
          sub: m.currentGradeLabel ?? t('noYear'),
        }))}
      />
      <PipelineColumn
        title={t('inClass')}
        subtitle={t('inClassSub')}
        color="green"
        count={pipeline.inClass.length}
        items={pipeline.inClass.map(m => ({
          label: `${m.firstName} ${m.lastName}`,
          sub: m.currentGroup?.name ?? '',
        }))}
      />
    </div>
  );
}
```

## 4.9 Admin Panel — Group Generator

The panel is **draft-aware**: generation produces a persistent draft, and every edit
(move / add / remove / rename / capacity exception) saves back to the server so the work
survives a page refresh. Nothing commits until publish.

```typescript
// apps/admin/src/components/admin/classes/GroupGeneratorPanel.tsx
'use client';

import { useState } from 'react';
import { useQuery, useMutation } from '@apollo/client';
import {
  GENERATE_GROUPS, GET_GROUP_DRAFT, UPDATE_DRAFT_MEMBER, PUBLISH_GROUPS, DISCARD_DRAFT,
} from '@/lib/graphql/operations/classes';
import { GeneratePrompt } from './GeneratePrompt';
import { DraftReviewBoard } from './DraftReviewBoard';

export function GroupGeneratorPanel({ classesSessionId }: { classesSessionId: string }) {
  const [draft, setDraft] = useState<GroupDraft | null>(null);
  const [published, setPublished] = useState(false);

  // On mount: restore an in-progress draft if one exists (page was refreshed)
  useQuery(GET_GROUP_DRAFT, {
    variables: { classesSessionId },
    onCompleted: (d) => { if (d.getGroupDraft) setDraft(d.getGroupDraft); },
  });

  const [generateGroups, { loading: generating }] = useMutation(GENERATE_GROUPS, {
    onCompleted: (d) => setDraft(d.generateGroups),
  });
  const [updateMember]  = useMutation(UPDATE_DRAFT_MEMBER);
  const [publishGroups, { loading: publishing }] = useMutation(PUBLISH_GROUPS, {
    onCompleted: () => setPublished(true),
  });
  const [discardDraft]  = useMutation(DISCARD_DRAFT);

  const handleMoveMember = async (
    memberId: string, fromGroupIndex: number | null, toGroupIndex: number,
  ) => {
    const { data } = await updateMember({
      variables: { classesSessionId, memberId, fromGroupIndex, toGroupIndex },
    });
    // Re-fetch fresh draft state after the edit persists
    setDraft(prev => ({ ...prev!, lastEditedAt: data.updateDraftMember.lastEditedAt }));
  };

  if (published) return <div className="success-state">Groups published ✓</div>;

  if (!draft) {
    return (
      <GeneratePrompt
        onGenerate={() => generateGroups({ variables: { sessionId: classesSessionId } })}
        loading={generating}
      />
    );
  }

  return (
    <DraftReviewBoard
      draft={draft}
      onMoveMember={handleMoveMember}
      onPublish={() => publishGroups({ variables: { classesSessionId } })}
      onRegenerate={() => generateGroups({ variables: { sessionId: classesSessionId } })}
      onDiscard={async () => { await discardDraft({ variables: { classesSessionId } }); setDraft(null); }}
      publishing={publishing}
    />
  );
}
```

### What the `DraftReviewBoard` shows

One card per group, with a live capacity indicator (`8 / 12`) that turns amber at 90% and
red at cap. Each suggested member shows why they were placed (friendship / grade / override)
and, for friendships, the name of the friend already in the group. Members move by dropdown
(mobile) or drag-and-drop (desktop); both call `updateDraftMember`. A locked group at capacity
shows an admin-only "approve exception" action. Absent existing members are shown greyed but
still counted toward capacity until explicitly removed.

```
┌─────────────────────────────────────────────────────┐
│  🔵 Orion · Prep 2 · 2024              8 / 12  ✓    │
│  Servant: Michael Torres                            │
├─────────────────────────────────────────────────────┤
│  ● Sarah Johnson      Confirmed · Prep 3            │
│  ● Mina Samir         Confirmed · Prep 2            │
│  ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ (3 absent, counted) │
│  + Peter Hanna     ← Friendship · friend: Mina      │
│  + Nour Kamal      ← Grade match · Prep 2           │
├─────────────────────────────────────────────────────┤
│  [+ Add member]            [Move all absent out ↓]  │
└─────────────────────────────────────────────────────┘
```

## 4.10 Admin Login Page

```typescript
// apps/admin/src/app/[locale]/login/page.tsx
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations, useLocale } from 'next-intl';

export default function LoginPage() {
  const t = useTranslations('admin.login');
  const locale = useLocale();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',   // receive the httpOnly session cookie
      body: JSON.stringify({ email, password }),
    });

    if (!res.ok) {
      setError(t('error.invalidCredentials'));
      setLoading(false);
      return;
    }

    const { role } = await res.json();
    router.push(`/${locale}/dashboard`);
  };

  return (
    <div className="login-page" dir={locale === 'ar' ? 'rtl' : 'ltr'}>
      <form onSubmit={handleLogin} className="login-form">
        <h1 className="login-title">{t('title')}</h1>
        <input
          type="email" value={email} onChange={e => setEmail(e.target.value)}
          placeholder={t('emailPlaceholder')} required autoComplete="email"
        />
        <input
          type="password" value={password} onChange={e => setPassword(e.target.value)}
          placeholder={t('passwordPlaceholder')} required autoComplete="current-password"
        />
        {error && <div className="error-msg">{error}</div>}
        <button type="submit" disabled={loading}>
          {loading ? t('loggingIn') : t('btnLogin')}
        </button>
      </form>
    </div>
  );
}
```

## 4.11 RTL / Bilingual Layout Notes

- Set `dir="rtl"` on the root element when `locale === 'ar'`
- Use CSS logical properties throughout: `padding-inline-start` not `padding-left`, `margin-inline-end` not `margin-right`
- The keypad, success screen, and all cards are symmetrical — no LTR/RTL variants needed
- Arabic numerals: use standard Western digits (٠١٢... is NOT used) — Arabic speakers in Egypt use Western digits for phone numbers
- Font stack: add `'Noto Sans Arabic'` before the system stack so Arabic text renders with a proper Arabic font
- The `LanguageToggle` in both apps switches locale via `next-intl`'s `useRouter().push()` with the new locale prefix — preference is saved in a cookie

```css
/* globals.css — logical property examples */
.form-label { margin-inline-end: 8px; }
.keypad     { direction: inherit; }   /* keypad inherits RTL correctly */
.badge      { padding-inline: 10px 10px; }

/* Arabic font */
@import url('https://fonts.googleapis.com/css2?family=Noto+Sans+Arabic:wght@400;600;700;800&display=swap');

:root {
  --font-body: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans Arabic', system-ui, sans-serif;
}
```
---

# APPENDIX A — GRAPHQL MUTATIONS QUICK REFERENCE

## Check-In Subdomain (Public — no auth)

```graphql
# 1. Called on every page load — records open, evaluates location, returns linked member
#    input includes optional gps { lat, lng, accuracy } if the user granted permission
mutation RecordAttendanceOpen($input: RecordOpenInput!) {
  recordAttendanceOpen(input: $input) {
    sessionStatus        # OPEN | CLOSED | NOT_FOUND
    locationSignal       # TRUSTED | SUSPICIOUS | UNKNOWN | NOT_COLLECTED
    allowAttendance      # false when GPS clearly places user away from church
    session { id title status }
    member {
      id firstName lastName phone gradeValue gradeRefCycle gradeOverridden
      currentGrade currentGradeLabel currentGradeLabelAr
      classStatus currentGroup { id name }
    }
    device { id memberId }
  }
}

# 2a. Returning member taps "That's me"
mutation ConfirmCheckin($input: ConfirmCheckinInput!) {
  confirmCheckin(input: $input) {
    id status confirmedAt
    member { id firstName lastName }
  }
}

# 2b. New visitor fills form
mutation RegisterAndCheckin($input: RegisterCheckinInput!) {
  registerAndCheckin(input: $input) {
    id status confirmedAt
    member { id firstName lastName }
  }
}

# 2c. New visitor taps skip
mutation SkipAndCheckin($input: SkipCheckinInput!) {
  skipAndCheckin(input: $input) {
    id status confirmedAt
  }
}

# Device re-link (phone changed)
mutation RelinkDevice($input: RelinkDeviceInput!) {
  relinkDevice(input: $input) {
    id memberId
    member { id firstName lastName phone }
  }
}

# Sign-up only — register data without attendance (via /join/[signup_token])
mutation SignupOnly($input: SignupOnlyInput!) {
  signupOnly(input: $input) {
    member { id firstName lastName phone }
    session { id title }
  }
}
```

## Admin Subdomain (Requires session cookie)

```graphql
# Session management
mutation CreateSession($input: CreateSessionInput!) {
  createSession(input: $input) { id sessionToken signupToken status }
}
mutation OpenSession($id: ID!) {
  openSession(id: $id) { id status openedAt }
}
mutation CloseSession($id: ID!) {
  closeSession(id: $id) { id status closedAt }   # also sets signup_enabled = 0
}
# Toggle the sign-up link on/off for an open session
mutation EnableSignup($id: ID!)  { enableSignup(id: $id)  { id signupToken signupEnabled } }
mutation DisableSignup($id: ID!) { disableSignup(id: $id) { id signupEnabled } }

# Live dashboard
query SessionDashboard($sessionId: ID!) {
  sessionDashboard(sessionId: $sessionId) {
    session { id title status openedAt }
    counts { status count }
    records {
      id status confirmedAt openedAt isFlagged flagReason
      member { id firstName lastName phone currentGrade currentGradeLabel currentGradeLabelAr currentGroup { name } }
      device { id deviceToken }
    }
    flags {
      id flagReason member { firstName lastName }
    }
  }
}

# Member pipeline — four states
query MembersByStatus {
  membersByRegistrationStatus {
    unregistered { phone }
    newRegistered { id firstName lastName phone gradeValue gradeRefCycle currentGrade currentGradeLabel createdAt }
    registeredUnassigned { id firstName lastName phone gradeValue gradeRefCycle currentGrade currentGradeLabel }
    inClass { id firstName lastName phone currentGrade currentGradeLabel currentGroup { id name } }
  }
}

# Classes — generation (produces a draft)
mutation GenerateGroups($sessionId: ID!) {
  generateGroups(sessionId: $sessionId) {
    totalEligible
    needsAssignment
    currentCycleYear
    proposals {
      groupId displayName isExisting formationYear cohortSnapshot
      capacityOverride
      presentMembers { id firstName lastName currentGradeLabel }
      absentMembers  { id firstName lastName }
      suggestedNewMembers {
        member { id firstName lastName currentGradeLabel }
        placementReason          # FRIENDSHIP | GRADE_PROXIMITY | NEW_GROUP | ADMIN_OVERRIDE
        friendInGroup
      }
    }
  }
}

# Restore an in-progress draft on page load (survives refresh)
query GetGroupDraft($classesSessionId: ID!) {
  getGroupDraft(classesSessionId: $classesSessionId) {
    id status lastEditedAt draftData
  }
}

# Draft edits — each persists to DB, nothing locked mid-edit
mutation UpdateDraftMember($classesSessionId: ID!, $memberId: ID!, $fromGroupIndex: Int, $toGroupIndex: Int!) {
  updateDraftMember(classesSessionId: $classesSessionId, memberId: $memberId,
                    fromGroupIndex: $fromGroupIndex, toGroupIndex: $toGroupIndex) { id lastEditedAt }
}
mutation AddMemberToDraft($classesSessionId: ID!, $memberId: ID!, $toGroupIndex: Int!) {
  addMemberToDraft(classesSessionId: $classesSessionId, memberId: $memberId, toGroupIndex: $toGroupIndex) { id }
}
mutation RemoveMemberFromDraft($classesSessionId: ID!, $memberId: ID!) {
  removeMemberFromDraft(classesSessionId: $classesSessionId, memberId: $memberId) { id }
}
mutation SetDraftCapacityException($classesSessionId: ID!, $groupIndex: Int!, $note: String!) {
  setDraftCapacityException(classesSessionId: $classesSessionId, groupIndex: $groupIndex, note: $note) { id }
}
mutation RenameDraftGroup($classesSessionId: ID!, $groupIndex: Int!, $name: String!) {
  renameDraftGroup(classesSessionId: $classesSessionId, groupIndex: $groupIndex, name: $name) { id }
}
mutation DiscardDraft($classesSessionId: ID!) {
  discardDraft(classesSessionId: $classesSessionId) { id status }
}

# Commit the draft — creates groups, assigns members, snapshots the session
mutation PublishGroups($classesSessionId: ID!) {
  publishGroups(classesSessionId: $classesSessionId) { id status publishedAt }
}

# Servant-only special access
mutation MarkClassesAccess($sessionId: ID!, $memberId: ID!, $jumpIn: Boolean!, $targetGroupId: ID) {
  markClassesAccess(sessionId: $sessionId, memberId: $memberId, jumpIn: $jumpIn, targetGroupId: $targetGroupId) {
    id status
  }
}

# Group capacity management
mutation SetGroupCapacity($groupId: ID!, $capacity: Int!, $reason: String) {
  setGroupCapacity(groupId: $groupId, capacity: $capacity, reason: $reason) {
    id capacityOverride capacity { current cap available isAtCap }
  }
}

# Attendance location history (admin-visible location + IP signals per check-in)
query AttendanceLocationHistory($sessionId: ID!) {
  attendanceLocationHistory(sessionId: $sessionId) {
    id member { firstName lastName }
    locationSignal locationDistanceM locationAccuracyM
    ipCity ipCountry ipIsChurchNetwork
  }
}

# Device admin
query ListDevices($churchId: ID) {
  devices(churchId: $churchId) {
    id deviceToken lastSeenAt isPrimary relinkedAt
    member { id firstName lastName phone }
    previousMember { id firstName lastName }
  }
}

mutation UnlinkDevice($deviceId: ID!, $reason: String) {
  unlinkDevice(deviceId: $deviceId, reason: $reason) {
    id memberId
  }
}

# Manual flag resolution
mutation ResolveFlag($attendanceId: ID!, $notes: String) {
  resolveFlag(attendanceId: $attendanceId, notes: $notes) {
    id flagResolved
  }
}

mutation ManualAddAttendance($sessionId: ID!, $memberId: ID!, $notes: String) {
  manualAddAttendance(sessionId: $sessionId, memberId: $memberId, notes: $notes) {
    id status
  }
}
```

---

# APPENDIX B — IMPLEMENTATION ROADMAP

## Week 1 — Core Check-In (MVP)

**Backend**
- [ ] Database schema migration (all tables above)
- [ ] `ChurchesModule` — seed one church record
- [ ] `UsersModule` — seed one Super Admin user
- [ ] `AuthModule` — login/logout/me endpoints
- [ ] `MembersModule` — CRUD + phone lookup
- [ ] `DevicesModule` — find-or-create, link, relink
- [ ] `SessionsModule` — create, open, close
- [ ] `AttendanceModule` — `recordOpen`, `confirmCheckin`, `registerAndCheckin`, `skipAndCheckin`
- [ ] `SignupModule` — `signupOnly` + sign-up token on sessions
- [ ] `TenantGuard` wired (single church mode)
- [ ] `SessionAuthGuard` on all admin resolvers

**Frontend — Check-in app**
- [ ] Next.js project with next-intl, Arabic default locale
- [ ] Device ID module (three-layer storage)
- [ ] Apollo client (public, no credentials)
- [ ] `useCheckinFlow` hook — all state machine logic
- [ ] All screens (Loading, SessionClosed, Idle, Confirm, NewVisitor, WrongDevice, Relink, Success, SignupOnly, RemoteBlocked)
- [ ] Keypad component — large tap targets, keyboard support
- [ ] RTL layout with logical CSS properties
- [ ] i18n strings — Arabic + English

**Frontend — Admin app**
- [ ] Next.js project with login page
- [ ] Apollo client (with credentials)
- [ ] Session dashboard — stats + attendance log table
- [ ] Open/close session controls
- [ ] QR code generation for session token
- [ ] Basic member list

## Week 2 — Classes + Pipeline

**Backend**
- [ ] `ClassGroupsModule` — groups, membership, capacity utils
- [ ] `ClassesSessionsModule` — classes session + snapshot
- [ ] `GroupGenerationModule` — placement algorithm (friendship → grade → new)
- [ ] `GroupDraftsModule` — draft persistence + edit mutations + `publishGroups` transaction
- [ ] `FriendshipsModule` — friendship graph + inference job
- [ ] `membersByRegistrationStatus` query (four-state pipeline)
- [ ] Capacity enforcement at generation, draft-edit, and publish

**Frontend — Admin**
- [ ] Member status pipeline (four columns)
- [ ] Group generator panel + persistent draft review board (move/add/remove/rename)
- [ ] Live capacity indicators + admin exception flow
- [ ] Class group management (rename, reassign servant)
- [ ] Servant role scoping (only see their group)

## Week 3 — Polish + Safeguards

**Backend**
- [ ] `DeviceRelinkLog` fully wired
- [ ] Flag queue queries
- [ ] `resolveFlag` + `manualAddAttendance` mutations
- [ ] Ghost tracking report query
- [ ] CSV export endpoint
- [ ] `NotificationsModule` wired (no-op, feature-flagged)
- [ ] Input rate limiting on public mutations (prevent abuse)

**Frontend — Both apps**
- [ ] Flags queue in admin
- [ ] Ghost opens tab in session dashboard
- [ ] Device registry + unlink UI
- [ ] Language toggle (AR ↔ EN) in both apps
- [ ] Loading states, error boundaries, offline detection
- [ ] Admin: relinking approval flow

## Week 3 — Entry Modes, Location & Safeguards

**Backend**
- [ ] `ClassesAccessModule` — `markClassesAccess` (jump-in / classes-only), servant-only
- [ ] `LocationModule` — GPS geofence eval + IP secondary signal + MaxMind GeoLite2
- [ ] Location-aware attendance: block clearly-remote check-ins, route to sign-up
- [ ] `classes_consent` wiring into generation eligibility
- [ ] `DeviceRelinkLog` fully wired
- [ ] Flag queue queries + `resolveFlag` + `manualAddAttendance`
- [ ] Ghost tracking report query
- [ ] CSV export endpoint
- [ ] `NotificationsModule` wired (no-op, feature-flagged)
- [ ] Rate limiting on public mutations

**Frontend — Both apps**
- [ ] Location permission request + GPS capture on check-in
- [ ] Remote-blocked screen → offer sign-up path
- [ ] Servant classes-access controls (mark jump-in / classes-only)
- [ ] Location/IP column in attendance history
- [ ] Flags queue, ghost opens tab, device registry + unlink
- [ ] Language toggle (AR ↔ EN), error boundaries, offline detection

## Future — Multi-tenancy, App, Expansion

- [ ] `FEATURE_MULTI_TENANT=true` — subdomain-to-church resolution
- [ ] Sunday service, Bible study meeting types
- [ ] Classes module for other meeting types
- [ ] Mobile app (React Native) reusing device-id package and GraphQL layer
- [ ] NFC tag support (same URL scheme as QR, browser handles it identically)
- [ ] Email notifications (`FEATURE_EMAIL_NOTIFICATIONS=true`)
- [ ] Camp / event registration module
- [ ] Attendance analytics and trend reports

---

# APPENDIX C — SECURITY CHECKLIST

| # | Item | Owner |
|---|---|---|
| 1 | All admin GraphQL resolvers gated by `SessionAuthGuard` + `RolesGuard` | Backend |
| 2 | Public mutations rate-limited by IP (e.g. 30 req/min per IP) | Backend |
| 3 | `SESSION_SECRET` min 32 chars, rotated in production | DevOps |
| 4 | `httpOnly: true` on session cookie — not accessible from JS | Backend |
| 5 | `COOKIE_DOMAIN` set to `.yourdomain.com` — scoped, not `*` | Backend |
| 6 | `CORS` only allows `ADMIN_ORIGIN` and `CHECKIN_ORIGIN` | Backend |
| 7 | Phone numbers stored as-is (no PII encryption needed for MVP, plan for later) | Backend |
| 8 | Device re-link always logs to `device_relink_log` — never deleted | Backend |
| 9 | Device unlink by admin always creates a flag entry | Backend |
| 10 | `church_id` injected from server context, never trusted from client | Backend |
| 11 | SQL injection: TypeORM parameterized queries only — no raw string interpolation | Backend |
| 12 | Passwords: bcrypt cost factor 12 minimum | Backend |
| 13 | Admin login: rate-limit to 5 attempts per 15 min per IP | Backend |
| 14 | Session token in QR is UUID v4 — not guessable, not sequential | Backend |
| 15 | Check-in page has `robots: noindex` — prevents search engine crawling | Frontend |
| 16 | Admin app has `X-Frame-Options: DENY` header | Frontend/DevOps |
| 17 | GPS coordinates collected only when `geofence_enabled = 1`; disclosed to users | Backend/Legal |
| 18 | Location never hard-blocks on denied/unavailable permission — only on explicit remote GPS | Backend |
| 19 | Suspicious-location check-ins go to flags queue, never auto-rejected | Backend |
| 20 | Sign-up token is separate from session token; both UUID v4, non-sequential | Backend |
| 21 | Classes-access mutations are servant-only (`@Roles(SUPER_ADMIN, SERVANT)`) | Backend |
| 22 | Capacity exceptions require admin + recorded reason on the membership row | Backend |
| 23 | Group draft `draft_data` JSON validated on read — never trust shape blindly | Backend |
| 24 | IP geolocation uses local MaxMind DB — no per-request external call leaking IPs | Backend |

---

# APPENDIX D — NAMING CONVENTIONS SUMMARY

```
Database tables:     snake_case plural        e.g. attendance_records
TypeORM entities:    PascalCase singular      e.g. AttendanceRecord
NestJS modules:      PascalCase + Module      e.g. AttendanceModule
NestJS services:     PascalCase + Service     e.g. AttendanceService
NestJS resolvers:    PascalCase + Resolver    e.g. AttendanceResolver
GraphQL types:       PascalCase               e.g. AttendanceRecord
GraphQL fields:      camelCase                e.g. confirmedAt
GraphQL mutations:   camelCase verb-noun      e.g. confirmCheckin, registerAndCheckin
GraphQL queries:     camelCase noun/noun+By   e.g. sessions, membersByStatus
Next.js pages:       kebab-case route         e.g. /sessions/[id]
React components:    PascalCase               e.g. AttendanceLogTable
React hooks:         camelCase use* prefix    e.g. useCheckinFlow
i18n keys:           dot.nested.camelCase     e.g. checkin.error.phoneNotFound
CSS classes:         kebab-case               e.g. stat-card, btn-primary
Env variables:       SCREAMING_SNAKE_CASE     e.g. SESSION_SECRET
Feature folders:     kebab-case               e.g. classes-access/, group-drafts/
Coupled entities:    live in parent slice     e.g. class-group-member.entity.ts in class-groups/
```

## Architecture rule (recap)

One vertical slice per business domain — own Module, Service, Resolver, entity, DTOs.
Couple an entity into a parent slice ONLY if it is tiny, simple, will never expand, and is
naturally owned by that parent (audit logs, immutable snapshots, membership join tables).
When adding a new meeting type later (Sunday service, camps), create a NEW slice that reuses
shared services — never edit the youth slice.

---

# APPENDIX E — COMPLETE SCHEMA MIGRATION REFERENCE

This is the full list of tables and the order to create them (respecting foreign keys).
Use this as the migration checklist for the backend team.

## Table creation order

```
1.  churches                  (no dependencies)
2.  users                     → churches
3.  members                   → churches
4.  devices                   → churches, members
5.  device_relink_log         → churches  (coupled into DevicesModule)
6.  member_friendships        → churches, members
7.  sessions                  → churches, users
8.  attendance_records        → churches, sessions, members, devices, users(marked_by)
9.  class_groups              → churches, users(servant)
10. class_group_members       → churches, class_groups, members, users(exception_by)
11. classes_sessions          → churches, sessions
12. class_session_groups      → churches, classes_sessions, class_groups, members
13. group_generation_drafts   → churches, classes_sessions, users
```

## Column additions by version (for reference)

```sql
-- ─── churches ────────────────────────────────────────────────────────────
current_cycle_year      SMALLINT UNSIGNED NOT NULL DEFAULT 2025;  -- grade derivation
cycle_rollover_month    TINYINT UNSIGNED  NOT NULL DEFAULT 9;
cycle_rollover_day      TINYINT UNSIGNED  NOT NULL DEFAULT 1;
default_group_capacity  TINYINT UNSIGNED  NOT NULL DEFAULT 12;     -- group cap default
geofence_lat            DECIMAL(10,7) NULL;                        -- location config
geofence_lng            DECIMAL(10,7) NULL;
geofence_radius_m       INT UNSIGNED  NOT NULL DEFAULT 150;
geofence_enabled        TINYINT(1)    NOT NULL DEFAULT 0;
church_public_ip        VARCHAR(45)   NULL;

-- ─── members ─────────────────────────────────────────────────────────────
-- (education_year REMOVED — replaced by grade snapshot)
grade_value             TINYINT UNSIGNED  NULL;
grade_ref_cycle         SMALLINT UNSIGNED NULL;
grade_is_confirmed      TINYINT(1)        NOT NULL DEFAULT 0;
grade_overridden        TINYINT(1)        NOT NULL DEFAULT 0;
grade_notes             VARCHAR(500)      NULL;

-- ─── sessions ────────────────────────────────────────────────────────────
signup_token            VARCHAR(64) NULL UNIQUE;                   -- sign-up link
signup_enabled          TINYINT(1)  NOT NULL DEFAULT 0;

-- ─── attendance_records ──────────────────────────────────────────────────
-- status enum extended: + SIGNUP_ONLY, CLASSES_ONLY, CLASSES_JUMP_IN
classes_consent         TINYINT(1) NOT NULL DEFAULT 0;             -- generation eligibility
marked_by               CHAR(36)   NULL;                            -- servant who marked
location_signal         ENUM('TRUSTED','SUSPICIOUS','UNKNOWN','NOT_COLLECTED') NOT NULL DEFAULT 'NOT_COLLECTED';
location_source         ENUM('GPS','WIFI','IP','NONE') NULL;
location_lat            DECIMAL(10,7) NULL;
location_lng            DECIMAL(10,7) NULL;
location_accuracy_m     INT UNSIGNED NULL;
location_distance_m     INT UNSIGNED NULL;
ip_address              VARCHAR(45)  NULL;                          -- IP secondary signal
ip_country              VARCHAR(2)   NULL;
ip_city                 VARCHAR(100) NULL;
ip_is_church_network    TINYINT(1)   NOT NULL DEFAULT 0;

-- ─── class_groups ────────────────────────────────────────────────────────
-- (name, education_year REMOVED — replaced by identity model)
formation_cycle_year    SMALLINT UNSIGNED NOT NULL;
cohort_grade_snapshot   TINYINT UNSIGNED  NULL;
display_name            VARCHAR(100)      NOT NULL;
name_is_custom          TINYINT(1)        NOT NULL DEFAULT 0;
capacity_override       TINYINT UNSIGNED  NULL;
capacity_override_reason VARCHAR(500)     NULL;

-- ─── class_group_members ─────────────────────────────────────────────────
capacity_exception      TINYINT(1)   NOT NULL DEFAULT 0;
capacity_exception_by   CHAR(36)     NULL;
capacity_exception_note VARCHAR(500) NULL;

-- ─── NEW TABLES ──────────────────────────────────────────────────────────
member_friendships          (undirected social graph)
group_generation_drafts     (persistent editable group-review draft, JSON)
```

## Seed data required before first use

```
1. One churches row — set current_cycle_year, geofence coords (if used), default_group_capacity
2. One users row — SUPER_ADMIN, bcrypt password
3. (Optional) Pre-existing class_groups if migrating from a prior system
```
