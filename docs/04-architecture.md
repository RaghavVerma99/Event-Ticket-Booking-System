# 04 — Architecture

**Style:** modular monolith, layered/hexagonal-lite, one deployable API and one SPA.
**Goal:** make business rules obvious, testable, and hard to bypass.

---

## 1. Architectural goals

| Goal                                     | How the architecture supports it                                                     |
| ---------------------------------------- | ------------------------------------------------------------------------------------ |
| Correct booking under concurrency        | Atomic conditional seat decrement in a transaction                                   |
| Business rules independent of frameworks | Domain/application layers import no Express, Prisma, or React                        |
| Fast TDD loop                            | App factory separated from `listen`; repositories replaceable; pure domain functions |
| Clear failure modes                      | Typed `AppError` hierarchy mapped to one HTTP error envelope                         |
| Secure by default                        | Auth middleware, RBAC guard, Zod at the boundary, DB constraints as backstop         |
| Reviewable in 72 hours                   | Small number of layers, meaningful names, ADRs, no speculative abstraction           |
| Deployable anywhere                      | 12-factor config, PostgreSQL only, static SPA build                                  |

---

## 2. System context (C4 level 1)

```mermaid
flowchart LR
  A[Attendee] -->|browse, book, cancel| S[Event Ticket Booking System]
  AD[Admin] -->|manage events, add seats| S
  S -->|persist users, events, bookings| DB[(PostgreSQL)]
  R[Reviewer] -->|clone, test, deploy, inspect history| S
```

---

## 3. Containers (C4 level 2)

```mermaid
flowchart TB
  subgraph Browser
    SPA["React SPA<br/>Vite build · Tailwind · Router 8 · TanStack Query"]
  end

  subgraph Server["Express API (Node 24)"]
    HTTP["HTTP interface<br/>routes · controllers · middleware"]
    APP["Application services<br/>AuthService · EventService · BookingService"]
    DOM["Domain<br/>rules · errors · value checks"]
    INFRA["Infrastructure<br/>Prisma repositories · bcrypt · jose · pino"]
  end

  DB[(PostgreSQL 18)]

  SPA -->|"HTTPS JSON<br/>cookie or Bearer"| HTTP
  HTTP --> APP
  APP --> DOM
  APP --> INFRA
  INFRA --> DB
```

**Rules**

- `HTTP` may depend on `APP` and `DOM`.
- `APP` may depend on `DOM` and on repository **interfaces**.
- `DOM` depends on nothing (except standard library/types).
- `INFRA` implements interfaces and depends on Prisma/driver libraries.
- No circular dependencies. No Prisma types leak into controllers.

---

## 4. Backend component view

```mermaid
flowchart LR
  subgraph Middleware
    RID[request-id]
    LOG[pino-http]
    HEL[helmet]
    CORS[cors allow-list]
    BODY[json limit 100kb]
    COOKIE[cookie-parser]
    RL[rate limit]
    AUTH[authenticate]
    ROLE[requireRole]
    VAL[validate zod]
    ERR[error handler]
  end

  subgraph Routes
    AR[auth.routes]
    ER[event.routes]
    BR[booking.routes]
    HR[health.routes]
  end

  subgraph Services
    AS[AuthService]
    ES[EventService]
    BS[BookingService]
  end

  subgraph Ports
    UR[UserRepository]
    EVR[EventRepository]
    BKR[BookingRepository]
    PH[PasswordHasher]
    TS[TokenService]
    CLK[Clock]
  end

  subgraph Adapters
    PRA[PrismaUserRepository]
    PRE[PrismaEventRepository]
    PRB[PrismaBookingRepository]
    BCR[BcryptHasher]
    JOSE[JoseTokenService]
    SYS[SystemClock]
  end

  AR --> AS
  ER --> ES
  BR --> BS
  AS --> UR & PH & TS
  ES --> EVR
  BS --> BKR & EVR & CLK
  UR -.-> PRA
  EVR -.-> PRE
  BKR -.-> PRB
  PH -.-> BCR
  TS -.-> JOSE
  CLK -.-> SYS
```

### Layer responsibilities

| Layer             | Contains                                                      | Must not contain            |
| ----------------- | ------------------------------------------------------------- | --------------------------- |
| `interfaces/http` | Routers, controllers, middleware, Zod schemas, DTO mappers    | Business decisions, SQL     |
| `application`     | Use cases, transaction orchestration, authorization decisions | Express types, Prisma calls |
| `domain`          | Entities, invariants, error types, pure helpers               | I/O, framework imports      |
| `infrastructure`  | Prisma repositories, hashing, JWT, clock, logging             | HTTP knowledge              |

### Target backend structure

```text
backend/src/
├── config/
│   └── env.ts                 # Zod-validated process.env
├── domain/
│   ├── errors.ts              # AppError + subclasses + error codes
│   ├── booking.ts             # pure rules: canBook, canCancel, totalPrice
│   └── event.ts               # normaliseCode, future check
├── application/
│   ├── ports.ts               # repository/hasher/token/clock interfaces
│   ├── auth.service.ts
│   ├── event.service.ts
│   └── booking.service.ts
├── infrastructure/
│   ├── db.ts                  # PrismaClient + PrismaPg adapter
│   ├── repositories/
│   │   ├── prisma-user.repository.ts
│   │   ├── prisma-event.repository.ts
│   │   └── prisma-booking.repository.ts
│   ├── security/
│   │   ├── bcrypt.hasher.ts
│   │   └── jose.token-service.ts
│   └── clock.ts
├── interfaces/http/
│   ├── middleware/
│   │   ├── authenticate.ts
│   │   ├── require-role.ts
│   │   ├── validate.ts
│   │   ├── request-id.ts
│   │   └── error-handler.ts
│   ├── schemas/
│   │   ├── auth.schema.ts
│   │   ├── event.schema.ts
│   │   └── booking.schema.ts
│   ├── controllers/
│   ├── routes/
│   └── mappers/
├── app.ts                     # buildApp(deps): Express
├── server.ts                  # env, DB connect, listen, graceful shutdown
└── generated/prisma/          # generated client (git-ignored)
```

---

## 5. Middleware order and request lifecycle

```text
request
  → request-id (uuid, response header)
  → pino-http (structured access log, redaction)
  → helmet (security headers)
  → cors (dev / direct clients only)
  → express.json({ limit: "100kb" })
  → cookie-parser
  → global rate limit (skipped in test)
  → route
      → authenticate (optional for public reads, required for protected routes)
      → requireRole("ADMIN") where applicable
      → validate(zod schema) for params/query/body
      → controller
      → service
      → repository / transaction
  → 404 handler
  → error handler (maps AppError/Prisma/Zod to envelope)
response
```

**Why this order:** request identity and logging first, security headers before
bodies, parsers before validation, auth before authorization, and one terminal
error handler so every failure has the same shape.

---

## 6. Authentication and authorization

### Registration

```mermaid
sequenceDiagram
  autonumber
  participant C as Client
  participant R as auth.routes
  participant S as AuthService
  participant H as PasswordHasher
  participant U as UserRepository
  participant T as TokenService
  C->>R: POST /api/auth/register {name,email,password}
  R->>R: Zod validation + email normalise
  R->>S: register(input)
  S->>U: findByEmail(email)
  alt exists
    S-->>R: Conflict(EMAIL_TAKEN)
    R-->>C: 409 error envelope
  else new
    S->>H: hash(password)
    S->>U: create({role: USER, passwordHash})
    S->>T: sign({sub, role})
    S-->>R: {user, token}
    R-->>C: 201 + Set-Cookie httpOnly + body token
  end
```

Registration **ignores any client-supplied role** (BR-12/BR-21). The admin account
is created by the seed script only.

### Login and session

```mermaid
sequenceDiagram
  autonumber
  participant C as Client
  participant R as auth.routes
  participant S as AuthService
  participant U as UserRepository
  participant H as PasswordHasher
  participant T as TokenService
  C->>R: POST /api/auth/login {email,password}
  R->>S: login(email,password)
  S->>U: findByEmail(email)
  alt missing or mismatch
    S->>H: verify against a dummy hash (timing equalisation)
    S-->>R: Unauthorized(INVALID_CREDENTIALS)
    R-->>C: 401 generic message
  else valid
    S->>T: sign({sub, role, email})
    S-->>R: {user, token}
    R-->>C: 200 + httpOnly cookie + body token
  end
```

- Token: HS256, `sub`, `role`, `email`, `iat`, `exp` (60 min), `iss`.
- Cookie: `httpOnly`, `SameSite=Lax`, `Secure` in production, `Path=/`.
- The API accepts either the cookie or `Authorization: Bearer <token>`.
- `authenticate` loads the user by `sub` so role changes/deletions take effect.
- `requireRole("ADMIN")` runs after authentication and returns `403` on mismatch.
- Cookie-authenticated state-changing requests also verify `Origin` against the
  allow-list (CSRF defence-in-depth).

### Protected-route matrix

| Route group                                                                           | Auth     | Role                    |
| ------------------------------------------------------------------------------------- | -------- | ----------------------- |
| `POST /auth/register`, `POST /auth/login`, `GET /health`, event reads                 | public   | —                       |
| `GET /auth/me`, `POST /auth/logout`                                                   | required | any                     |
| `POST /events`, `PUT /events/:id`, `DELETE /events/:id`, `POST /events/:id/add-seats` | required | admin                   |
| `POST /events/:id/book`, `GET /bookings/me`, `POST /bookings/:id/cancel`              | required | any (ownership checked) |

---

## 7. Booking transaction (the critical path)

```mermaid
sequenceDiagram
  autonumber
  participant C as Client
  participant R as booking.routes
  participant S as BookingService
  participant DB as PostgreSQL
  C->>R: POST /api/events/:id/book {tickets: 2}
  R->>R: authenticate + Zod (integer >= 1)
  R->>S: book(userId, eventId, tickets)
  S->>DB: BEGIN
  S->>DB: UPDATE events SET seatsAvailable=seatsAvailable-$tickets WHERE id=$1 AND deletedAt IS NULL AND startsAt>now AND seatsAvailable>=$tickets
  alt update count == 0
    S->>DB: SELECT event by id
    S-->>R: 404/409 (EVENT_NOT_FOUND / EVENT_STARTED / SOLD_OUT / TICKETS_EXCEED_AVAILABILITY)
    R-->>C: mapped error
  else valid
    S->>DB: INSERT booking (unitPrice snapshot, totalPrice, CONFIRMED)
    S->>DB: COMMIT
    S-->>R: booking
    R-->>C: 201 booking
  end
```

**Why the atomic conditional update:** two concurrent requests for the last seat
must not both succeed. The single conditional `UPDATE ... WHERE seatsAvailable >= tickets`
makes the check-and-decrement atomic in PostgreSQL. A zero update count means the
request lost the race or the event is invalid; the service then reads the row to
return a precise error.

**Transaction rules**

- Keep the transaction short: no hashing, no network calls, no logging I/O.
- Never call `listen` or the HTTP layer from inside a transaction.
- Use guarded transitions (`UPDATE ... WHERE status=CONFIRMED` /
  `WHERE seatsAvailable >= tickets`) as the concurrency invariant.
- Retry transient transaction conflicts (`P2034`/`P2028`) a small bounded number
  of times; map exhausted retries to a retryable error.

### Cancellation transaction

```mermaid
sequenceDiagram
  autonumber
  participant C as Client
  participant S as BookingService
  participant DB as PostgreSQL
  C->>S: POST /api/bookings/:id/cancel
  S->>DB: BEGIN
  S->>DB: SELECT booking by id
  alt not found
    S-->>C: 404 BOOKING_NOT_FOUND
  else owner mismatch
    S-->>C: 403 FORBIDDEN
  else status = CANCELLED
    S-->>C: 409 BOOKING_ALREADY_CANCELLED
  else event already started
    S-->>C: 409 EVENT_STARTED
  else valid
    S->>DB: UPDATE booking SET status=CANCELLED, cancelledAt=now() WHERE id=$1 AND status=CONFIRMED
    alt update count == 0
      S-->>C: 409 BOOKING_ALREADY_CANCELLED
    else
      S->>DB: UPDATE event SET seatsAvailable = seatsAvailable + tickets
      S->>DB: COMMIT
      S-->>C: 200 cancelled booking
    end
  end
```

Admins may inspect bookings for support, but the cancellation rule is enforced
against the **booking owner**, not the admin role (BR-07).

---

## 8. Event search design

`GET /api/events/search` builds a Prisma `where` from optional filters:

| Param                   | Semantics                                                          |
| ----------------------- | ------------------------------------------------------------------ |
| `q`                     | Case-insensitive substring across `name`, `venue`, `category` (OR) |
| `venue`                 | Case-insensitive substring                                         |
| `category`              | Case-insensitive exact match                                       |
| `from` / `to`           | Inclusive `startsAt` range (ISO-8601)                              |
| `minPrice` / `maxPrice` | Inclusive integer INR range                                        |
| `page` / `limit`        | Offset pagination; default 1 / 20; max 100                         |
| `sort` / `order`        | `startsAt` (default) or `price`/`name`; `asc`/`desc`               |

Base predicate for both list and search:

```text
deletedAt IS NULL AND startsAt > now()
```

All supplied filters combine with `AND` (A-14). Text matching uses
`mode: "insensitive"`; `%` and `_` are escaped if raw SQL is used. Results include
`X-Total-Count`, `X-Page`, `X-Limit` headers.

**Scale note:** `ILIKE '%term%'` cannot use a B-tree index. At demo scale this is
fine. For production, add `pg_trgm` GIN indexes on `name`, `venue`, and `category`
(documented as a stretch goal, not MVP complexity).

---

## 9. Error architecture

One envelope, one mapper:

```json
{
  "error": {
    "code": "TICKETS_EXCEED_AVAILABILITY",
    "message": "Only 3 seats are available.",
    "details": { "requested": 5, "available": 3 },
    "requestId": "9f1c..."
  }
}
```

| Source                    | HTTP | Code examples                                                                           |
| ------------------------- | ---- | --------------------------------------------------------------------------------------- |
| Zod validation            | 400  | `VALIDATION_ERROR`                                                                      |
| Missing/invalid token     | 401  | `UNAUTHENTICATED`, `INVALID_TOKEN`                                                      |
| Wrong credentials         | 401  | `INVALID_CREDENTIALS`                                                                   |
| Role mismatch / not owner | 403  | `FORBIDDEN`                                                                             |
| Unknown resource          | 404  | `EVENT_NOT_FOUND`, `BOOKING_NOT_FOUND`                                                  |
| Duplicate code/email      | 409  | `EVENT_CODE_TAKEN`, `EMAIL_TAKEN`                                                       |
| Business conflict         | 409  | `EVENT_STARTED`, `SOLD_OUT`, `TICKETS_EXCEED_AVAILABILITY`, `BOOKING_ALREADY_CANCELLED` |
| Body too large            | 413  | `PAYLOAD_TOO_LARGE`                                                                     |
| Rate limited              | 429  | `RATE_LIMITED`                                                                          |
| Unexpected                | 500  | `INTERNAL_ERROR` (message never leaks internals)                                        |
| Transaction contention    | 503  | `SERVICE_UNAVAILABLE` after bounded retries                                             |

Prisma mapping: `P2002` → 409 (`EMAIL_TAKEN` / `EVENT_CODE_TAKEN`);
`P2034`/`P2028` are retried and then mapped to 503. Unknown errors are logged with
the request ID and returned as a generic 500.

---

## 10. Frontend architecture

### Layers

```mermaid
flowchart TB
  P[Pages / routes] --> F[Feature components]
  F --> H[Feature hooks<br/>queries + mutations]
  H --> API[API client<br/>fetch + credentials + errors]
  H --> Q[TanStack Query cache]
  F --> UI[Shared UI primitives]
  P --> A[Auth provider]
  A --> API
```

### Routes

| Path                     | Access                                                    | Purpose                   |
| ------------------------ | --------------------------------------------------------- | ------------------------- |
| `/`                      | public                                                    | Upcoming events dashboard |
| `/events/:id`            | public (not implemented; booking is via dashboard dialog) | Event detail + book       |
| `/login`                 | public (redirect if authed)                               | Login                     |
| `/register`              | public (redirect if authed)                               | Registration              |
| `/bookings`              | user                                                      | My bookings + cancel      |
| `/admin`                 | admin                                                     | Admin layout              |
| `/admin/events`          | admin                                                     | Event table               |
| `/admin/events/new`      | admin                                                     | Create form               |
| `/admin/events/:id/edit` | admin                                                     | Edit form + add seats     |
| `*`                      | public                                                    | Not found                 |

### State ownership

| State                          | Owner                                          |
| ------------------------------ | ---------------------------------------------- |
| Session/user                   | `AuthProvider` hydrated by `GET /auth/me`      |
| Server data (events, bookings) | TanStack Query                                 |
| Filters / pagination           | URL search params (`useSearchParams`)          |
| Form state                     | React local state (small forms)                |
| Modals/toasts                  | Local component state + a small toast provider |
| Theme                          | CSS (`prefers-color-scheme`), no global store  |

Query keys:

```text
["events", { q, venue, category, from, to, minPrice, maxPrice, page }]
["event", id]
["bookings", "me"]
```

Mutations invalidate `["events"]` / `["event", id]` / `["bookings","me"]` as
appropriate, so seat counts and booking status stay consistent without manual
cache surgery.

### API client

- `fetch` wrapper with `credentials: "include"`.
- Injects `Authorization: Bearer` only if a token is held in memory (optional;
  the cookie is the primary transport).
- Parses the error envelope into a typed `ApiError`.
- On `401` (except auth bootstrap/login/register), clears auth state and redirects to `/login?next=...`.
- Uses `fetch` with `credentials: include`; request abort-on-unmount is a follow-up improvement.

### UI structure

```text
frontend/src/
├── app/
│   ├── router.tsx
│   ├── providers.tsx
│   └── layouts/
│       ├── public-layout.tsx
│       └── admin-layout.tsx
├── features/
│   ├── auth/         # forms, useAuth, guards
│   ├── events/       # list, card, filters, detail, booking dialog
│   ├── bookings/     # my bookings, cancel mutation
│   └── admin/        # table, form, add-seats dialog
├── components/       # Button, Input, Dialog, Badge, EmptyState, Spinner
├── lib/              # api-client, query-client, format, cn
└── main.tsx
```

### UX and accessibility

- Every async view has loading, empty, error, and success states.
- Booking dialog: quantity stepper, min/max, live total, server error inline,
  Escape/overlay close, focus trap, `aria-live` for errors.
- Book button disabled with a reason when sold out or started.
- Status badges use text + colour (not colour alone).
- Labels, `aria-describedby`, visible focus rings, logical heading order.
- Mobile-first layout at 375 px; desktop grid at 1024 px+.

---

## 11. Security architecture (STRIDE)

| Threat                     | Control                                                                                             |
| -------------------------- | --------------------------------------------------------------------------------------------------- |
| **Spoofing**               | Password hashing, JWT signature verification, short expiry, rate-limited login                      |
| **Tampering**              | Zod validation, parameterised Prisma queries, DB constraints, server-side authorization             |
| **Repudiation**            | Booking records with `bookedAt`/`cancelledAt`, request IDs, structured logs                         |
| **Information disclosure** | Generic login errors, no password hash in responses, log redaction, helmet, no stack traces in prod |
| **Denial of service**      | Rate limits, 100 kb body cap, pagination cap, transaction timeouts                                  |
| **Elevation of privilege** | Role read from DB/token, admin-only guard, no client role on register, IDOR ownership checks        |
| **XSS**                    | React escaping, no `dangerouslySetInnerHTML`, CSP at the host                                       |
| **CSRF**                   | `SameSite=Lax`, Origin check, same-origin production rewrite                                        |
| **Clickjacking**           | `X-Frame-Options`/CSP via helmet                                                                    |
| **SQL injection**          | Prisma parameterisation; raw SQL only with tagged templates                                         |
| **Secret leakage**         | `.env` ignored, platform secret store, no secrets in logs or prompts                                |

Additional hardening: `helmet`, CORS allow-list, `express.json` limit, password
max length 72 bytes (bcrypt), no user enumeration, constant-time-ish login path
(dummy hash verification).

---

## 12. Observability and operations

| Concern  | Implementation                                                                                        |
| -------- | ----------------------------------------------------------------------------------------------------- |
| Logs     | `pino` JSON, one line per request, `requestId`, redact `authorization`, `cookie`, `password`, `token` |
| Errors   | Central handler logs code + stack (server-side only) + request ID                                     |
| Health   | `GET /api/health` returns `{status, db, uptime, version}`; DB ping with timeout                       |
| Shutdown | `SIGTERM`/`SIGINT`: stop accepting, close HTTP server, `prisma.$disconnect()`                         |
| Config   | Zod-validated env at boot; fail fast with a readable message                                          |
| Metrics  | Out of scope; documented as a future Prometheus/OpenTelemetry addition                                |

---

## 13. Deployment architecture

```mermaid
flowchart TB
  B[Browser] -->|HTTPS| V["Vercel<br/>static SPA + rewrite /api/*"]
  V -->|proxy| R["Render web service<br/>Node 24 · Express"]
  R -->|TLS| N[(Render PostgreSQL 18)]
  R -->|migrations on release<br/>direct TLS| N
  GH[GitHub Actions] -->|test · build| V
  GH -->|test · build · deploy hook| R
```

- Same-origin rewrite keeps the auth cookie first-party.
- Local dev uses Vite's proxy for the same reason.
- API and SPA have independent build pipelines; the API owns migrations.
- A single-container fallback (Express serves `frontend/dist`) is documented in
  [ADR-0008](adr/0008-deployment-topology.md) if the split deploy misbehaves.

---

## 14. Architecture trade-offs (deliberate)

| Trade-off                    | Why acceptable now                    | Upgrade path                                       |
| ---------------------------- | ------------------------------------- | -------------------------------------------------- |
| No refresh-token rotation    | 60-min token; demo sessions are short | Add refresh token + `tokenVersion`                 |
| Stateless JWT, no revocation | Logout clears cookie; low-risk demo   | `tokenVersion` column checked in auth middleware   |
| Soft delete only             | Preserves booking history             | Admin restore endpoint                             |
| Offset pagination            | Demo data is small                    | Keyset pagination                                  |
| No shared contracts package  | 72-hour simplicity                    | `packages/contracts` with Zod + OpenAPI generation |
| No caching layer             | PostgreSQL is fast at this scale      | Redis for hot event lists                          |
| No background jobs           | No emails/payments in scope           | Queue + worker                                     |

---

## 15. Architecture decision records

- [ADR-0001 — Tech stack](adr/0001-tech-stack.md)
- [ADR-0002 — Layering and API style](adr/0002-layering-and-api-style.md)
- [ADR-0003 — JWT transport](adr/0003-auth-jwt-cookie.md)
- [ADR-0004 — PostgreSQL and Prisma 7](adr/0004-database-and-orm.md)
- [ADR-0005 — Booking concurrency](adr/0005-booking-concurrency.md)
- [ADR-0006 — Frontend state and routing](adr/0006-frontend-state-and-routing.md)
- [ADR-0007 — Testing strategy](adr/0007-testing-strategy.md)
- [ADR-0008 — Deployment topology](adr/0008-deployment-topology.md)
- [ADR-0009 — Soft-delete events](adr/0009-soft-delete-events.md)
