# Blueprint — Event Ticket Booking System

**One-page master plan.** Detailed documents are linked at the bottom.

---

## 1. Executive summary

Build a production-shaped, full-stack event ticketing application in **72 hours**
for the Incubyte Software Craftsperson Apprenticeship. The assessment rewards the
**HOW** as much as the **WHAT**: TDD discipline, clean structure, SOLID design,
frequent narrated commits, transparent AI usage, and a working deployment.

The plan is a **thin-slice, test-first build**:

1. Prove the toolchain and deploy a walking skeleton.
2. Build authentication and event management as vertical slices.
3. Build the booking engine with transactional concurrency control.
4. Build the React SPA against the real API.
5. Harden with E2E tests, accessibility, security, CI/CD, and documentation.
6. Ship a live URL, screenshots, test report, and verbatim AI history.

---

## 2. Product scope

### Must have (assessment-critical)

- Register, login, JWT-protected endpoints, user/admin roles.
- Event CRUD (admin), upcoming list, multi-filter search.
- Booking with ticket validation, price snapshot, seat decrement.
- Cancellation by owner before start, seat return, no double cancel.
- React SPA: auth forms, event dashboard, search/filter, booking dialog,
  my bookings, admin event forms.
- PostgreSQL persistence (not in-memory).
- TDD commit history and meaningful test coverage.
- README with setup, screenshots, AI usage; `prompts/` history; test report.
- CI pipeline; live deployment (stretch but strongly recommended).

### Should have

- Concurrency-safe booking (atomic conditional updates) with a test proving no oversell.
- Same-origin production deployment so the JWT cookie is first-party.
- Admin seed script, demo data, health endpoint, structured logs.
- Responsive, accessible UI with loading/empty/error states.
- OpenAPI contract and ADRs.

### Could have (only if ahead of schedule)

- Refresh-token rotation, token revocation (`tokenVersion`).
- Event detail page, booking reference codes, email notifications.
- Dark mode, animation polish, PostgreSQL trigram search indexes.
- k6 smoke test, Sentry, Docker image publishing.

### Won't have (explicitly out of scope)

- Payments, refunds, seat maps, waiting lists, multi-currency.
- Social login, email verification, password reset.
- Microservices, message queues, Kubernetes, multi-tenancy.
- Native mobile apps.

---

## 3. System blueprint

```mermaid
flowchart TB
  subgraph Client
    SPA["React 19 SPA<br/>Vite 8 · Tailwind 4 · Router 8 · TanStack Query"]
  end

  subgraph API["Express 5 API (Node 24 + TS)"]
    MW["Middleware<br/>helmet · CORS · rate limit · auth · Zod"]
    R["Routes + Controllers"]
    SVC["Application services<br/>auth · events · bookings"]
    DOM["Domain rules<br/>pricing · eligibility · invariants"]
    REPO["Repositories<br/>Prisma adapters"]
    ERR["Error mapper<br/>typed AppError → HTTP"]
    MW --> R --> SVC --> DOM
    SVC --> REPO
    SVC --> ERR
  end

  subgraph Data
    PG[(PostgreSQL 18)]
  end

  SPA -->|"HTTPS JSON<br/>JWT cookie or Bearer"| MW
  REPO --> PG
```

**Dependency rule:** HTTP → application → domain. Domain and application never
import Express, Prisma, or React. Infrastructure implements the ports the
application needs. This keeps business rules unit-testable without a server or DB.

---

## 4. Domain blueprint

```mermaid
erDiagram
  User ||--o{ Booking : places
  Event ||--o{ Booking : receives

  User {
    uuid id PK
    string name
    string email UK
    string passwordHash
    enum role
    datetime createdAt
  }
  Event {
    uuid id PK
    string code UK
    string name
    string venue
    string category
    datetime startsAt
    int price
    int seatsAvailable
    datetime deletedAt
  }
  Booking {
    uuid id PK
    uuid userId FK
    uuid eventId FK
    int tickets
    int unitPrice
    int totalPrice
    datetime bookedAt
    enum status
    datetime cancelledAt
  }
```

Key invariants:

- `Event.code` is unique and normalised to uppercase.
- `1 ≤ tickets ≤ seatsAvailable` and `startsAt > now()` at booking time.
- `totalPrice = unitPrice × tickets`, snapshot at booking time.
- A booking is `CONFIRMED` or `CANCELLED`; cancellation is owner-only, pre-start,
  and idempotency is rejected (second cancel → `409`).
- Seat mutation and booking insertion happen in one transaction with atomic conditional updates.

Full schema and constraints: [`docs/05-data-model.md`](docs/05-data-model.md).

---

## 5. API blueprint

| Area     | Endpoints                                                                                                                               |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Auth     | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`                                          |
| Events   | `GET /api/events`, `GET /api/events/search`, `GET /api/events/:id`, `POST /api/events`, `PUT /api/events/:id`, `DELETE /api/events/:id` |
| Bookings | `POST /api/events/:id/book`, `POST /api/events/:id/add-seats`, `GET /api/bookings/me`, `POST /api/bookings/:id/cancel`                  |
| Ops      | `GET /api/health`                                                                                                                       |

Conventions: JSON, ISO-8601 UTC timestamps, integer INR prices, UUID IDs,
cursor-free page/limit pagination, one error envelope. Full contract:
[`docs/06-api-spec.md`](docs/06-api-spec.md) and
[`docs/openapi.yaml`](docs/openapi.yaml).

---

## 6. Quality blueprint

| Gate                | Tool                                 | Threshold                 |
| ------------------- | ------------------------------------ | ------------------------- |
| Formatting          | Prettier                             | clean                     |
| Linting             | ESLint 10 + typescript-eslint        | zero errors               |
| Types               | `tsc --noEmit`                       | clean                     |
| Backend unit        | Vitest 5                             | domain ≥ 90%              |
| Backend integration | Vitest + Supertest + real PostgreSQL | all green                 |
| Frontend            | Vitest + RTL + MSW                   | ≥ 70%                     |
| E2E                 | Playwright                           | critical paths green      |
| Build               | Vite + `tsc`                         | production build succeeds |
| Security            | helmet, rate limit, Zod, IDOR tests  | no high findings          |
| Accessibility       | axe / manual keyboard pass           | no critical violations    |
| Deploy              | GitHub Actions → Vercel/Render       | healthy `/api/health`     |

**TDD evidence:** each behaviour starts with a failing test commit, then a minimal
implementation commit, then an optional refactor commit. Commit messages follow
Conventional Commits and include the AI co-author trailer when applicable.

Full strategy: [`docs/07-testing-strategy.md`](docs/07-testing-strategy.md).

---

## 7. 72-hour roadmap

| Window           | Focus                                                                          | Exit criteria                                           |
| ---------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------- |
| **Day 1 AM**     | Repository, tooling, Docker, CI skeleton, env, health endpoint, ADRs           | `docker compose up`, `GET /health` green, CI runs       |
| **Day 1 PM**     | Auth slice (register/login/me/logout/admin seed) test-first                    | Auth integration tests green; cookie + Bearer both work |
| **Day 2 AM**     | Events CRUD + search test-first                                                | Business rules and filters covered                      |
| **Day 2 PM**     | Booking + cancellation + concurrency test-first                                | No-oversell test green; cancellation rules green        |
| **Day 3 AM**     | React SPA: auth, events, search, booking, my bookings                          | Core attendee flow works against real API               |
| **Day 3 Midday** | Admin UI, polish, responsive/a11y, error/empty states                          | Admin can manage events from UI                         |
| **Day 3 PM**     | Playwright E2E, deploy, README, screenshots, test report, prompts, final audit | Submission checklist complete                           |

Detailed hour-by-hour plan, cut lines, and commit narrative:
[`docs/02-plan.md`](docs/02-plan.md).

---

## 8. Success criteria

A reviewer should be able to:

1. Clone the repo, run two commands, and use the app.
2. Read the README and understand the product, architecture, and trade-offs.
3. See a commit history where tests precede implementation.
4. Run the test suite and see business rules and concurrency proven.
5. Open the live URL and complete register → search → book → cancel.
6. Verify AI usage is disclosed, co-authored, and fully logged in `prompts/`.
7. Ask "why this design?" and find the answer in an ADR or interview-prep doc.

**Definition of done:** all Must-have items complete, CI green on `main`, README
screenshots captured, test report populated, deployed URL healthy, and every
business rule traceable to a test.

---

## 9. Immediate next actions

1. Confirm stack choice and deadline assumptions.
2. Initialise the Git repository and pin Node 24.
3. Scaffold `backend/`, `frontend/`, `docker-compose.yml`, `.env.example`.
4. Write the first failing test: `POST /api/auth/register` returns `201`.
5. Stand up PostgreSQL and the health endpoint; make CI green.
6. Export this planning session into `prompts/` before it is lost.

---

## 10. Document map

- [Audit](docs/00-audit.md) · [Requirements](docs/01-requirements.md) · [Plan](docs/02-plan.md)
- [Research](docs/03-research.md) · [Architecture](docs/04-architecture.md) · [Data model](docs/05-data-model.md)
- [API spec](docs/06-api-spec.md) · [OpenAPI](docs/openapi.yaml) · [Testing](docs/07-testing-strategy.md)
- [DevOps](docs/08-devops-delivery.md) · [Risks](docs/09-risk-register.md) · [AI usage](docs/10-ai-usage.md)
- [Interview prep](docs/11-interview-prep.md) · [Test report](docs/test-report.md) · [ADRs](docs/adr/)
