# Event Ticket Booking System

> Full-stack TDD kata built for the **Incubyte Software Craftsperson Apprenticeship** assessment.

**Status:** Full-stack implementation is complete and verified locally: 56 backend
tests (27 unit + 29 integration, including real-PostgreSQL tests in CI), 11 frontend
RTL tests, 5 Playwright Chromium journeys, coverage thresholds, and production builds. The latest pushed
commit (`18e89f0`) is green on GitHub Actions (`48985224893`). This workspace adds
P1/P2 hardening (booking dialog with live total, URL-synced filters, accessibility
labels/alerts, 401 session handling, health timeout, rate-limit/origin tests,
Docker ignores) and documentation/license updates. The SPA is deployed at
<https://event-ticket-booking-system-nu.vercel.app/> and its `/api/*` rewrite now
targets the Render API. Render is running, but its database environment still
needs to be pointed at the initialized Render PostgreSQL instance. The hardening
and docs-refresh commits are local only in this environment because GitHub push
credentials are unavailable; CI evidence below refers to `18e89f0`. See
[`BLUEPRINT.md`](BLUEPRINT.md) and [`docs/`](docs/).

|                       |                                                                                                     |
| --------------------- | --------------------------------------------------------------------------------------------------- |
| **Assessment window** | 10 Dec 2026 → 13 Dec 2026, 22:00 IST (assumed)                                                      |
| **Stack**             | Node.js 24 LTS + TypeScript + Express 5 + Prisma 7 + PostgreSQL 18                                  |
| **Frontend**          | React 19 + Vite 7 + Tailwind CSS 4 + React Router 7 + TanStack Query 5                              |
| **Testing**           | Vitest 3 + Supertest 7 + React Testing Library + Playwright 1.65                                    |
| **Delivery**          | GitHub Actions CI (green on `18e89f0`); Vercel SPA deployed; Render API deployed (DB env needs fix) |

> **Live demo:** <https://event-ticket-booking-system-nu.vercel.app/>
> **Test report:** [`docs/test-report.md`](docs/test-report.md)
> **AI usage disclosure:** [`docs/10-ai-usage.md`](docs/10-ai-usage.md)

---

## 1. What this project is

A single-page event ticketing application with a REST API, persistent PostgreSQL
database, JWT authentication, role-based administration, event search, ticket
booking, and cancellation.

**Attendees can**

- Register, log in, and stay logged in securely.
- Browse upcoming events and search by name, venue, category, date range, and price range.
- Book a whole number of tickets, subject to availability and event start time.
- See their bookings and cancel eligible ones before the event starts.

**Admins can**

- Create, update, and delete events.
- Add seats to an event.
- Review the full catalogue, including past events (`includePast=true` is
  admin-only), from a dedicated admin area.

**The engineering story**

- Tests were written first; the commit history narrates red → green → refactor.
- Business rules are enforced at the API boundary, in the domain layer, and with
  database constraints as a final backstop.
- Booking is transactional and concurrency-safe: two simultaneous requests can
  never oversell an event.
- Every AI-assisted commit carries a co-author trailer. Session exports are kept
  in [`prompts/`](prompts/) (verbatim JSON exports), and the index records each
  session and any redactions.

---

## 2. Architecture at a glance

```mermaid
flowchart LR
  U[Attendee / Admin] -->|HTTPS| W["React SPA<br/>Vite · Tailwind · React Router"]
  W -->|"JSON /api/*<br/>httpOnly JWT cookie"| A["Express API<br/>Node 24 · TypeScript"]
  A -->|Prisma 7| D[(PostgreSQL 18)]
  A -->|pino JSON logs| L[Logs · /api/health]
  CI[GitHub Actions] -->|lint · typecheck · test · build| A
  CI -->|lint · typecheck · test · build| W
```

Production uses a same-origin rewrite (`/api/*` on the frontend host → API), which
keeps the JWT cookie first-party and removes cross-site cookie problems:

```mermaid
flowchart TB
  B[Browser] -->|HTTPS| V["Vercel<br/>static SPA + /api rewrite"]
  V -->|proxy /api/*| R["Render<br/>Express API"]
  R -->|TLS| N[(Render PostgreSQL)]
```

Detailed diagrams, request flows, and component boundaries are in
[`docs/04-architecture.md`](docs/04-architecture.md).

---

## 3. Repository layout

```text
.
├── backend/                  # Express + TypeScript API
│   ├── prisma/               # schema, migrations, seed
│   ├── scripts/              # e2e DB reset script
│   ├── src/
│   │   ├── config/           # env parsing
│   │   ├── domain/           # errors/domain rules
│   │   ├── application/      # services / use cases
│   │   ├── infrastructure/   # Prisma repos, bcrypt/JWT adapters
│   │   ├── interfaces/http/  # routes, controllers, middleware, schemas
│   │   ├── app.ts            # Express app factory
│   │   └── server.ts         # process entry point
│   └── tests/                # unit + integration (real PostgreSQL)
├── frontend/                 # React SPA (Vite + Tailwind)
│   ├── src/
│   │   ├── api/              # API client/types
│   │   ├── auth/             # auth context + protected route
│   │   ├── components/       # layout/shared UI
│   │   ├── pages/            # events/login/register/bookings/admin
│   │   └── test/             # RTL setup
│   ├── e2e/                  # Playwright specs + helpers
│   ├── vercel.json           # SPA rewrite/security headers (deployment)
│   └── playwright.config.ts
├── docs/                     # audit/plan/architecture/ADRs/test report
├── prompts/                  # AI session exports (assessment requirement)
├── .github/workflows/ci.yml
├── docker-compose.yml
├── .env.example
└── README.md
```

> The layout is deliberately a **two-app repository**, not a heavy monorepo.
> Shared contracts are documented in OpenAPI and mirrored with Zod schemas in
> each app. See [ADR-0001](docs/adr/0001-tech-stack.md) for the trade-off.

---

## 4. Quick start

### Prerequisites

- Node.js **24 LTS** (`.nvmrc` pins it; Node 22.12+ also satisfies the toolchain)
- npm **11+**
- Docker + Docker Compose (for PostgreSQL)
- Git

### 1. Configure

```bash
git clone <repository-url> event-ticket-booking
cd event-ticket-booking
cp .env.example .env
# edit .env: generate JWT_SECRET, set admin credentials
```

Both the API scripts and Vite read this repository-root `.env` (only `VITE_*`
values are exposed to the browser). A `backend/.env` overrides the root file for
the API if you prefer app-local configuration.

Generate a strong local secret:

```bash
openssl rand -base64 48
```

### 2. Start PostgreSQL

```bash
docker compose up -d db
```

The compose file creates two databases:

- `event_booking` — development
- `event_booking_test` — integration tests

### 3. Backend

```bash
cd backend
npm install
npm run db:migrate      # prisma migrate dev
npm run db:generate     # prisma generate (required in Prisma 7)
npm run db:seed         # creates the admin + demo events
npm run dev             # http://localhost:3000
```

Health check: <http://localhost:3000/api/health>

### 4. Frontend

```bash
cd frontend
npm install
npm run dev             # http://localhost:5173
```

Vite proxies `/api` to `http://localhost:3000`, so the browser talks to one origin
in development too.

### 5. Demo credentials

The seed script reads these from `.env`:

| Role     | Email                                       | Password         |
| -------- | ------------------------------------------- | ---------------- |
| Admin    | `ADMIN_EMAIL` (default `admin@example.com`) | `ADMIN_PASSWORD` |
| Attendee | `user@example.com`                          | `Password123!`   |

---

### 4.1 Scripts

| Where    | Script                                                     | Purpose                                                                   |
| -------- | ---------------------------------------------------------- | ------------------------------------------------------------------------- |
| backend  | `npm run dev`                                              | Watch-mode API on `:3000`                                                 |
| backend  | `npm run build` / `start`                                  | Compile to `dist/` / run production build                                 |
| backend  | `npm run lint` / `format` / `format:check` / `typecheck`   | Quality gates                                                             |
| backend  | `npm run test:unit` / `test:integration` / `test:coverage` | Test suites                                                               |
| backend  | `npm run db:migrate` / `db:deploy`                         | Create a dev migration / apply committed migrations                       |
| backend  | `npm run db:generate` / `db:seed` / `db:studio`            | Prisma client, seed data, Studio                                          |
| frontend | `npm run dev` / `build` / `preview`                        | Vite dev server / static build / preview                                  |
| frontend | `npm run lint` / `format:check` / `typecheck`              | Quality gates                                                             |
| frontend | `npm run test` / `test:coverage`                           | Vitest + RTL                                                              |
| frontend | `npm run test:e2e`                                         | Playwright E2E (Chromium by default in CI; local cross-browser supported) |

## 5. Environment variables

| Variable              | Required | Example                                                       | Notes                                                |
| --------------------- | -------- | ------------------------------------------------------------- | ---------------------------------------------------- |
| `NODE_ENV`            | yes      | `development`                                                 | `test` disables rate limits and verbose logs         |
| `PORT`                | no       | `3000`                                                        | API port                                             |
| `DATABASE_URL`        | yes      | `postgresql://postgres:postgres@localhost:5432/event_booking` | Runtime connection                                   |
| `DIRECT_DATABASE_URL` | prod     | `postgresql://...`                                            | Migrations against Render PostgreSQL direct endpoint |
| `TEST_DATABASE_URL`   | test     | `...event_booking_test`                                       | Integration tests only                               |
| `JWT_SECRET`          | yes      | 48-byte random string                                         | HS256 signing key; never commit                      |
| `JWT_EXPIRES_IN`      | no       | `60m`                                                         | Access-token lifetime                                |
| `COOKIE_NAME`         | no       | `access_token`                                                | httpOnly cookie name                                 |
| `CORS_ORIGIN`         | dev      | `http://localhost:5173`                                       | Comma-separated allow-list                           |
| `ADMIN_EMAIL`         | seed     | `admin@example.com`                                           | Admin bootstrap only                                 |
| `ADMIN_PASSWORD`      | seed     | strong password                                               | Admin bootstrap only                                 |
| `DEMO_USER_EMAIL`     | seed     | `user@example.com`                                            | Demo attendee (local only)                           |
| `DEMO_USER_PASSWORD`  | seed     | `Password123!`                                                | Demo attendee (local only)                           |
| `SEED_DEMO_DATA`      | no       | `true`                                                        | Set `false` in production                            |
| `LOG_LEVEL`           | no       | `info`                                                        | pino level; access/error logs are disabled in tests  |
| `VITE_API_URL`        | no       | empty                                                         | API origin without `/api`; empty uses same-origin    |

Secrets live in `.env` locally and in the platform secret store in production.
`.env` is git-ignored; `.env.example` contains placeholders only.

---

## 6. API summary

Full contract: [`docs/06-api-spec.md`](docs/06-api-spec.md) and
[`docs/openapi.yaml`](docs/openapi.yaml).

| Method   | Path                        | Auth   | Purpose                                          |
| -------- | --------------------------- | ------ | ------------------------------------------------ |
| `POST`   | `/api/auth/register`        | public | Create an attendee account                       |
| `POST`   | `/api/auth/login`           | public | Authenticate; sets JWT cookie                    |
| `POST`   | `/api/auth/logout`          | user   | Clear the auth cookie                            |
| `GET`    | `/api/auth/me`              | user   | Current profile                                  |
| `GET`    | `/api/events`               | public | Upcoming events (paginated; admin `includePast`) |
| `GET`    | `/api/events/search`        | public | Filter by name/venue/category/date/price         |
| `GET`    | `/api/events/:id`           | public | Event detail                                     |
| `POST`   | `/api/events`               | admin  | Create event                                     |
| `PUT`    | `/api/events/:id`           | admin  | Update event                                     |
| `DELETE` | `/api/events/:id`           | admin  | Soft-delete event                                |
| `POST`   | `/api/events/:id/book`      | user   | Book tickets                                     |
| `POST`   | `/api/events/:id/add-seats` | admin  | Increase availability                            |
| `GET`    | `/api/bookings/me`          | user   | Current user's bookings                          |
| `POST`   | `/api/bookings/:id/cancel`  | owner  | Cancel eligible booking                          |
| `GET`    | `/api/health`               | public | Liveness/readiness                               |

`includePast=true` is honoured on both event-list endpoints only for an
authenticated **ADMIN**; it is ignored for anonymous and non-admin callers.
Public responses always exclude past and soft-deleted events.

Errors use one envelope:

```json
{
  "error": {
    "code": "TICKETS_EXCEED_AVAILABILITY",
    "message": "Only 3 seats are available.",
    "details": { "requested": 5, "available": 3 }
  }
}
```

---

## 7. Testing

```bash
# Backend
cd backend
npm run test:unit          # fast domain tests
npm run test:integration   # real PostgreSQL, Supertest
npm run test:coverage

# Frontend
cd frontend
npm run test               # Vitest + RTL
npm run test:coverage

# End-to-end (Playwright; starts real API + frontend via webServer)
npm run test:e2e -- --project=chromium
```

Quality gates enforced in CI (and locally):

- ESLint + Prettier
- `tsc --noEmit` (backend + frontend)
- Backend unit + real-PostgreSQL integration tests
- Frontend Vitest + RTL tests
- Coverage thresholds (Vitest)
- Production builds
- Playwright E2E (Chromium project in CI; Firefox/mobile also runnable locally)

Latest verified run (2026-12-12):

| Suite              | Result                                                       | Coverage (lines / branches / functions / statements) |
| ------------------ | ------------------------------------------------------------ | ---------------------------------------------------- |
| Backend (13 files) | 56/56 (27 unit + 29 integration; DB integration CI-verified) | see CI / local coverage run                          |
| Frontend (7 files) | 11/11                                                        | see local coverage run                               |
| Playwright         | Chromium 5/5; Firefox 5/5 and Pixel 5 1/1 locally            | —                                                    |
| GitHub Actions     | green on `18e89f0` (`48985224893`)                           | —                                                    |

> On a fresh database, apply migrations to `TEST_DATABASE_URL` (`npm run db:deploy`)
> before `test:integration`/`test:coverage`. CI runs this step automatically.
> WebKit could not run on the local host because `libevent-2.1.so.7` is missing.

See [`docs/07-testing-strategy.md`](docs/07-testing-strategy.md) and
[`docs/test-report.md`](docs/test-report.md) for the test matrix and latest evidence.

---

## 8. Deployment

Deployment is documented in [`docs/08-devops-delivery.md`](docs/08-devops-delivery.md)
(Render + Vercel + managed Postgres runbook, env vars, CORS/cookie notes, and
post-deploy smoke checks).

The live demo URL is <https://event-ticket-booking-system-nu.vercel.app/>.
`frontend/vercel.json` is checked in with an SPA fallback, security headers,
and an `/api/:path*` rewrite to
`https://event-ticket-booking-system-0jcg.onrender.com`.

**Live audit (2026-12-13):** Vercel SPA returns 200. The Vercel `/api/*` rewrite
is active and now proxies to Render: `/api/health` returns `503` from the Render
service instead of a Vercel 404. The Render API is up but reports `db: down`,
so its `DATABASE_URL` still points at an unreachable/uninitialized database. The
provided Render PostgreSQL database was initialized during this audit (Prisma
migrations + seed applied). Fix the Render DB env vars, restart the service, and
smoke-test register/login/book/cancel/admin through the Vercel URL.

`docker-compose.yml` provides PostgreSQL for local development; the API/frontend
run via npm scripts (Dockerfiles are included but not CI-validated).

---

## 9. Documentation index

| Document                                                     | Purpose                                                                |
| ------------------------------------------------------------ | ---------------------------------------------------------------------- |
| [`BLUEPRINT.md`](BLUEPRINT.md)                               | One-page master plan, scope, timeline, success criteria                |
| [`docs/00-audit.md`](docs/00-audit.md)                       | Historical pre-implementation audit, brief deconstruction, assumptions |
| [`docs/01-requirements.md`](docs/01-requirements.md)         | Personas, user stories, Gherkin acceptance criteria, business rules    |
| [`docs/02-plan.md`](docs/02-plan.md)                         | 72-hour execution plan, milestones, commit narrative, cut lines        |
| [`docs/03-research.md`](docs/03-research.md)                 | Stack research, verified versions, alternatives, citations             |
| [`docs/04-architecture.md`](docs/04-architecture.md)         | System/component/deployment architecture and request flows             |
| [`docs/05-data-model.md`](docs/05-data-model.md)             | ERD, Prisma schema, constraints, indexes, seed strategy                |
| [`docs/06-api-spec.md`](docs/06-api-spec.md)                 | REST contract, validation, status/error codes                          |
| [`docs/07-testing-strategy.md`](docs/07-testing-strategy.md) | TDD workflow, test matrix, concurrency and E2E strategy                |
| [`docs/08-devops-delivery.md`](docs/08-devops-delivery.md)   | CI/CD, Docker, environments, deployment runbook                        |
| [`docs/09-risk-register.md`](docs/09-risk-register.md)       | Risks, mitigations, open questions, decision log                       |
| [`docs/10-ai-usage.md`](docs/10-ai-usage.md)                 | AI policy compliance, co-author trailers, prompt-history procedure     |
| [`docs/11-interview-prep.md`](docs/11-interview-prep.md)     | Demo script, architecture narrative, likely interview questions        |
| [`docs/test-report.md`](docs/test-report.md)                 | Verified local/CI test results and coverage evidence                   |
| [`docs/adr/`](docs/adr/)                                     | Architecture decision records                                          |

---

## 10. My AI Usage

**Tools used:** OpenCode (coding agent). Exported session metadata records the
OpenCode (DeepSeek V4.1). No other AI
tools were used for this repository unless explicitly added here.

**How it was used:**

- Deconstructed the assessment into requirements, risks, and an execution plan.
- Drafted architecture/API/data/testing docs and aligned them with implementation.
- Generated scaffolding/tests and assisted debugging (Prisma/Express 5/E2E selectors).
- Assisted hardening (validation, concurrency safety, CI/E2E determinism, docs).

**Validation/guardrails:**

- Tests were used as the acceptance signal (real PostgreSQL integration + E2E).
- AI output was reviewed manually; no external project code was copied.
- Secrets were not committed; env examples use placeholders.
- AI-assisted commits include co-author trailers.

**Reflection:** AI was fastest for decomposition, scaffolding, and debugging.
It made incorrect assumptions (raw SQL locking approach, Express 5 query mutation
behavior, Prisma `contains` wildcard behavior, and stale documentation claims).
Those were caught by tests/CI and fixed. The main improvement for next time is
continuous prompt export and continuous doc/test-report updates.

Session exports: [`prompts/`](prompts/) (three sessions, 2026-12-10 → 2026-12-12).
Details: [`docs/10-ai-usage.md`](docs/10-ai-usage.md).

---

## 11. Screenshots

Working captures from the running app are stored in [`docs/assets/`](docs/assets/):

| File                                                       | What it shows          |
| ---------------------------------------------------------- | ---------------------- |
| [`2026-12-12_15-44.png`](docs/assets/2026-12-12_15-44.png) | Landing page + search  |
| [`2026-12-12_15-47.png`](docs/assets/2026-12-12_15-47.png) | My bookings            |
| [`2026-12-12_15-43.png`](docs/assets/2026-12-12_15-43.png) | `/api/health` response |

The final named screenshot set is still pending (see
[`docs/assets/README.md`](docs/assets/README.md) for the capture checklist):

- [ ] Landing / upcoming events (desktop + mobile)
- [ ] Search and filters active
- [ ] Booking dialog with validation
- [ ] My bookings with cancel action
- [ ] Admin event list
- [ ] Admin create/edit event form
- [ ] Test report / CI run
- [ ] Deployed application

---

## 12. Submission checklist

- [x] Public Git repository (GitHub remote configured)
- [x] Fresh repo history for this assessment
- [x] README with setup and **My AI Usage** (working screenshots committed; final set pending)
- [x] `prompts/` contains AI session exports (2026-12-10 → 2026-12-13; see `prompts/README.md`)
- [x] AI co-author trailer on commits
- [x] Test report with commands/counts/coverage and CI link
- [ ] Live deployment URL (Render + Vercel) and smoke-test evidence
- [x] CI pipeline green on pushed `main` commit (`18e89f0`)
- [x] Screenshots committed to `docs/assets/` (working set; final named set pending)
- [ ] No secrets, no copied code, no reused assessment repository (final self-check)
- [x] MIT `LICENSE` included

---

## 13. Known gaps

- **Live API wiring needs Render env fix (audited 2026-12-13):** Vercel SPA is live
  at <https://event-ticket-booking-system-nu.vercel.app/> and `frontend/vercel.json`
  now rewrites `/api/*` to <https://event-ticket-booking-system-0jcg.onrender.com>.
  The Render API is reachable but currently returns `503 db: down` on `/api/health`
  (and 500 on DB-backed routes), which means the Render service `DATABASE_URL`
  does not match a reachable/initialized database. The provided PostgreSQL
  database was initialized by this audit (migrations + seed applied). Fix Render
  env vars (`DATABASE_URL`, `DIRECT_DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGIN`),
  redeploy/restart, then smoke-test through the Vercel URL.
- **WebKit is unverified locally** because `libevent-2.1.so.7` is missing on the
  host. CI installs and runs Chromium only.
- **Docker runtime validation is outstanding.** `docker-compose.yml` and the
  Dockerfiles are documented but were not started in this environment.
- **Screenshots are a working set**; the final named/embedded set is still pending.
- **Accessibility is smoke-level**: axe checks serious/critical violations only.
  Manual keyboard/screen-reader verification is still recommended.
- **Optional-auth edge case:** a malformed/expired bearer token on a public
  events endpoint returns `401` rather than being treated as anonymous.
- **Render DB env still needs wiring.** The Vercel -> Render rewrite is active, but the Render service reports `db: down`; set its `DATABASE_URL`/`DIRECT_DATABASE_URL` to the initialized Render PostgreSQL instance and restart before the end-to-end demo.

---

## 14. License

MIT — see [`LICENSE`](LICENSE).
