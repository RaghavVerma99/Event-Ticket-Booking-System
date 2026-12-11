# Event Ticket Booking System

> Full-stack TDD kata built for the **Incubyte Software Craftsperson Apprenticeship** assessment.

**Status:** Full-stack implementation complete and verified locally (unit +
real-PostgreSQL integration + frontend RTL + Playwright E2E). Remote CI proof,
live deployment, screenshots, and final submission packaging remain pending.
See [`BLUEPRINT.md`](BLUEPRINT.md) for the one-page master plan and [`docs/`](docs/) for the full set.

|                       |                                                                          |
| --------------------- | ------------------------------------------------------------------------ |
| **Assessment window** | 10 Dec 2026 → 13 Dec 2026, 22:00 IST (assumed)                           |
| **Stack**             | Node.js 24 LTS + TypeScript + Express 5 + Prisma 7 + PostgreSQL 18       |
| **Frontend**          | React 19 + Vite 7 + Tailwind CSS 4 + React Router 7 + TanStack Query 5   |
| **Testing**           | Vitest 3 + Supertest 7 + React Testing Library + MSW 2 + Playwright 1.56 |
| **Delivery**          | GitHub Actions CI; Vercel + Render + Neon deployment target documented   |

> **Live demo:** _to be added after deployment_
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
- Manage the event catalogue from a dedicated admin area.

**The engineering story**

- Tests were written first; the commit history narrates red → green → refactor.
- Business rules are enforced at the API boundary, in the domain layer, and with
  database constraints as a final backstop.
- Booking is transactional and concurrency-safe: two simultaneous requests can
  never oversell an event.
- Every AI-assisted commit carries a co-author trailer. Session exports are kept
  verbatim in [`prompts/`](prompts/); the planning session is exported and the
  remaining sessions are exported before submission.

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
  R -->|TLS| N[(Neon PostgreSQL)]
```

Detailed diagrams, request flows, and component boundaries are in
[`docs/04-architecture.md`](docs/04-architecture.md).

---

## 3. Repository layout

```text
.
├── backend/                  # Express + TypeScript API
│   ├── prisma/
│   │   ├── schema.prisma
│   │   ├── migrations/
│   │   └── seed.ts
│   ├── src/
│   │   ├── config/           # env parsing, constants
│   │   ├── domain/           # entities, business rules, errors
│   │   ├── application/      # services / use cases
│   │   ├── infrastructure/   # Prisma repositories, password hashing, JWT
│   │   ├── interfaces/http/  # routes, controllers, middleware, schemas
│   │   ├── app.ts            # Express app factory (no listen)
│   │   ├── server.ts         # process entry point
│   │   └── generated/prisma/ # generated Prisma client (git-ignored)
│   ├── tests/
│   │   ├── unit/
│   │   ├── integration/
│   │   └── helpers/
│   ├── prisma.config.ts
│   ├── tsconfig.json
│   └── package.json
├── frontend/                 # React SPA
│   ├── src/
│   │   ├── app/              # router, providers, layouts
│   │   ├── features/         # auth, events, bookings, admin
│   │   ├── components/       # shared UI primitives
│   │   ├── lib/              # API client, query client, utils
│   │   └── main.tsx
│   ├── e2e/                  # Playwright specs
│   ├── vite.config.ts
│   └── package.json
├── docs/                     # audit, plan, research, architecture, ADRs
├── prompts/                  # verbatim AI session exports (assessment requirement)
├── .github/workflows/ci.yml
├── docker-compose.yml
├── .env.example
├── README.md
└── BLUEPRINT.md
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

| Where    | Script                                                     | Purpose                                             |
| -------- | ---------------------------------------------------------- | --------------------------------------------------- |
| backend  | `npm run dev`                                              | Watch-mode API on `:3000`                           |
| backend  | `npm run build` / `start`                                  | Compile to `dist/` / run production build           |
| backend  | `npm run lint` / `format` / `format:check` / `typecheck`   | Quality gates                                       |
| backend  | `npm run test:unit` / `test:integration` / `test:coverage` | Test suites                                         |
| backend  | `npm run db:migrate` / `db:deploy`                         | Create a dev migration / apply committed migrations |
| backend  | `npm run db:generate` / `db:seed` / `db:studio`            | Prisma client, seed data, Studio                    |
| frontend | `npm run dev` / `build` / `preview`                        | Vite dev server / static build / preview            |
| frontend | `npm run lint` / `format:check` / `typecheck`              | Quality gates                                       |
| frontend | `npm run test` / `test:coverage`                           | Vitest + RTL                                        |
| frontend | `npm run test:e2e`                                         | Playwright journeys (suite pending M6)              |

## 5. Environment variables

| Variable              | Required | Example                                                       | Notes                                               |
| --------------------- | -------- | ------------------------------------------------------------- | --------------------------------------------------- |
| `NODE_ENV`            | yes      | `development`                                                 | `test` disables rate limits and verbose logs        |
| `PORT`                | no       | `3000`                                                        | API port                                            |
| `DATABASE_URL`        | yes      | `postgresql://postgres:postgres@localhost:5432/event_booking` | Runtime connection                                  |
| `DIRECT_DATABASE_URL` | prod     | `postgresql://...`                                            | Migrations against Neon direct endpoint             |
| `TEST_DATABASE_URL`   | test     | `...event_booking_test`                                       | Integration tests only                              |
| `JWT_SECRET`          | yes      | 48-byte random string                                         | HS256 signing key; never commit                     |
| `JWT_EXPIRES_IN`      | no       | `60m`                                                         | Access-token lifetime                               |
| `COOKIE_NAME`         | no       | `access_token`                                                | httpOnly cookie name                                |
| `CORS_ORIGIN`         | dev      | `http://localhost:5173`                                       | Comma-separated allow-list                          |
| `ADMIN_EMAIL`         | seed     | `admin@example.com`                                           | Admin bootstrap only                                |
| `ADMIN_PASSWORD`      | seed     | strong password                                               | Admin bootstrap only                                |
| `DEMO_USER_EMAIL`     | seed     | `user@example.com`                                            | Demo attendee (local only)                          |
| `DEMO_USER_PASSWORD`  | seed     | `Password123!`                                                | Demo attendee (local only)                          |
| `SEED_DEMO_DATA`      | no       | `true`                                                        | Set `false` in production                           |
| `LOG_LEVEL`           | no       | `info`                                                        | pino level; access/error logs are disabled in tests |
| `VITE_API_URL`        | no       | empty                                                         | API origin without `/api`; empty uses same-origin   |

Secrets live in `.env` locally and in the platform secret store in production.
`.env` is git-ignored; `.env.example` contains placeholders only.

---

## 6. API summary

Full contract: [`docs/06-api-spec.md`](docs/06-api-spec.md) and
[`docs/openapi.yaml`](docs/openapi.yaml).

| Method   | Path                        | Auth   | Purpose                                  |
| -------- | --------------------------- | ------ | ---------------------------------------- |
| `POST`   | `/api/auth/register`        | public | Create an attendee account               |
| `POST`   | `/api/auth/login`           | public | Authenticate; sets JWT cookie            |
| `POST`   | `/api/auth/logout`          | user   | Clear the auth cookie                    |
| `GET`    | `/api/auth/me`              | user   | Current profile                          |
| `GET`    | `/api/events`               | public | Upcoming events (paginated)              |
| `GET`    | `/api/events/search`        | public | Filter by name/venue/category/date/price |
| `GET`    | `/api/events/:id`           | public | Event detail                             |
| `POST`   | `/api/events`               | admin  | Create event                             |
| `PUT`    | `/api/events/:id`           | admin  | Update event                             |
| `DELETE` | `/api/events/:id`           | admin  | Soft-delete event                        |
| `POST`   | `/api/events/:id/book`      | user   | Book tickets                             |
| `POST`   | `/api/events/:id/add-seats` | admin  | Increase availability                    |
| `GET`    | `/api/bookings/me`          | user   | Current user's bookings                  |
| `POST`   | `/api/bookings/:id/cancel`  | owner  | Cancel eligible booking                  |
| `GET`    | `/api/health`               | public | Liveness/readiness                       |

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
npm run test               # Vitest + RTL + MSW
npm run test:coverage

# End-to-end (Playwright suite pending M6)
npm run test:e2e
```

Quality gates in CI today:

- ESLint + Prettier clean
- `tsc --noEmit` clean in both apps
- Backend unit and integration tests green against PostgreSQL 18
- Frontend Vitest tests green
- Coverage reports generated and uploaded as CI artifacts
- Production builds succeed

Coverage thresholds and the Playwright critical-path suite are enforced/configured.
The test matrix maps every business rule to at least one automated test. See
[`docs/07-testing-strategy.md`](docs/07-testing-strategy.md) and
[`docs/test-report.md`](docs/test-report.md).

---

## 8. Deployment (recommended: Render + Vercel)

### A. PostgreSQL (managed)

1. Create a Postgres database (Render Postgres or Neon).
2. Copy connection string(s). Use pooled/runtime URL for `DATABASE_URL` and direct URL for `DIRECT_DATABASE_URL` when available (otherwise use the same URL for both).

### B. Backend API (Render Web Service)

1. Push repo to GitHub (`origin/main`).
2. Render → **New +** → **Web Service** → connect repo.
3. **Root Directory:** `backend`
4. **Build Command:**
   ```bash
   npm ci && npm run db:generate && npm run build
   ```
5. **Start Command:**
   ```bash
   npm run db:deploy && npm run start
   ```
6. **Environment variables:**
   - `NODE_ENV=production`
   - `PORT=3000` (or Render-provided port)
   - `DATABASE_URL=<managed postgres url>`
   - `DIRECT_DATABASE_URL=<direct postgres url>`
   - `JWT_SECRET=<strong random secret, >=32 chars>`
   - `JWT_EXPIRES_IN=60m`
   - `CORS_ORIGIN=https://<your-vercel-app>.vercel.app`
   - `BCRYPT_ROUNDS=12`
   - `SEED_DEMO_DATA=false` (recommended in prod)
   - `ADMIN_EMAIL` / `ADMIN_PASSWORD` (for one-time seed)
7. One-time seed (Render Shell): `npm run db:seed`
8. Verify: `GET https://<render-service>.onrender.com/api/health` returns `status: "ok"`.

### C. Frontend (Vercel)

1. Vercel → **Add New Project** → import same GitHub repo.
2. **Root Directory:** `frontend` (Framework: Vite).
3. **Build Command:** `npm run build` (default) | **Output:** `dist`
4. **Environment variable:**
   - `VITE_API_URL=https://<render-service>.onrender.com` (API origin only, no `/api`)
5. Deploy. Then set Render `CORS_ORIGIN` to the exact Vercel URL and redeploy API.

### D. Post-deploy smoke test

- Frontend loads events.
- Register/login/logout works.
- Booking/cancel works.
- Admin login + CRUD/add-seats works.
- Browser network shows CORS/auth requests succeeding (HTTPS).

> Notes: Cookie auth is `Secure` + `SameSite=Lax` in production. Use HTTPS origins only. For same-origin cookie deployments, put SPA and API behind one domain/proxy.

---

## 9. Documentation index

| Document                                                     | Purpose                                                             |
| ------------------------------------------------------------ | ------------------------------------------------------------------- |
| [`BLUEPRINT.md`](BLUEPRINT.md)                               | One-page master plan, scope, timeline, success criteria             |
| [`docs/00-audit.md`](docs/00-audit.md)                       | Current-state audit, brief deconstruction, assumptions              |
| [`docs/01-requirements.md`](docs/01-requirements.md)         | Personas, user stories, Gherkin acceptance criteria, business rules |
| [`docs/02-plan.md`](docs/02-plan.md)                         | 72-hour execution plan, milestones, commit narrative, cut lines     |
| [`docs/03-research.md`](docs/03-research.md)                 | Stack research, verified versions, alternatives, citations          |
| [`docs/04-architecture.md`](docs/04-architecture.md)         | System/component/deployment architecture and request flows          |
| [`docs/05-data-model.md`](docs/05-data-model.md)             | ERD, Prisma schema, constraints, indexes, seed strategy             |
| [`docs/06-api-spec.md`](docs/06-api-spec.md)                 | REST contract, validation, status/error codes                       |
| [`docs/07-testing-strategy.md`](docs/07-testing-strategy.md) | TDD workflow, test matrix, concurrency and E2E strategy             |
| [`docs/08-devops-delivery.md`](docs/08-devops-delivery.md)   | CI/CD, Docker, environments, deployment runbook                     |
| [`docs/09-risk-register.md`](docs/09-risk-register.md)       | Risks, mitigations, open questions, decision log                    |
| [`docs/10-ai-usage.md`](docs/10-ai-usage.md)                 | AI policy compliance, co-author trailers, prompt-history procedure  |
| [`docs/11-interview-prep.md`](docs/11-interview-prep.md)     | Demo script, architecture narrative, likely interview questions     |
| [`docs/test-report.md`](docs/test-report.md)                 | Test-report template populated after each full run                  |
| [`docs/adr/`](docs/adr/)                                     | Architecture decision records                                       |

---

## 9. My AI Usage

> This section will be finalised before submission. The working copy is
> [`docs/10-ai-usage.md`](docs/10-ai-usage.md).

**Tools used:** OpenCode with DeepSeek V4.1 Flash (planning, architecture,
scaffolding, test generation, debugging, documentation); _add any other tools
used, with exact product names._

**How it was used:**

- To deconstruct the assessment into traceable requirements and acceptance criteria.
- To research current stable versions and compare stack options.
- To draft architecture, schema, API contracts, and test matrices for human review.
- To generate boilerplate and test skeletons that were then reviewed, corrected,
  and driven by failing tests.
- To debug test failures and deployment issues.

**Guardrails:** tests were written before implementation; every generated line was
reviewed; no code was copied from other repositories; secrets and personal data
were never sent to a model; AI co-authorship is recorded in commit trailers.

**Reflection:** AI was fastest at decomposing the brief, drafting structure and
docs, and generating test skeletons. It was wrong on framework-specific details:
the first booking implementation used raw-SQL row locks and failed at runtime,
Express 5's `req.query` getter broke a naive mutation, and Prisma's `contains`
treated `%`/`_` as wildcards until the repository escaped them. A docs pass also
claimed E2E and coverage gates before those assets existed. Test-first work made
those mistakes visible: the concurrency, query-coercion, and wildcard regressions
each have a failing test behind the fix. Next time I would export prompts daily,
add E2E earlier, and keep implemented-versus-planned claims explicit. The full
reflection is in [`docs/10-ai-usage.md`](docs/10-ai-usage.md).

Full, unedited session exports live in [`prompts/`](prompts/). They are not
summarised or rewritten, as required by the assessment.

---

## 10. Screenshots

_To be captured after the UI is built and placed in `docs/assets/`._

- [ ] Landing / upcoming events (desktop + mobile)
- [ ] Search and filters active
- [ ] Booking dialog with validation
- [ ] My bookings with cancel action
- [ ] Admin event list
- [ ] Admin create/edit event form
- [ ] Test report / CI run
- [ ] Deployed application

---

## 11. Submission checklist

- [ ] Public Git repository (or `git bundle` verified)
- [ ] First commit dated after the assessment was received
- [ ] README with setup, screenshots, and **My AI Usage**
- [ ] `prompts/` contains every AI session, verbatim
- [ ] AI co-author trailer on every AI-assisted commit
- [ ] Test report with commands, counts, coverage, and CI link
- [ ] Live deployment URL (stretch)
- [ ] CI/CD pipeline green on `main`
- [ ] No secrets, no copied code, no reused assessment repository

---

## 12. License

MIT (or the license required by the assessment). See `LICENSE` when added.
