# 11 — Interview Preparation

> **Status:** Draft script. At demo time, only claim what is actually live. The
> Playwright suite and enforced coverage thresholds are implemented and green in
> CI; a public live deployment is still pending. The wording below assumes the
> deployment steps are complete.

The interview is tailored to your resume, projects, and basics. This document
turns the build into a clear narrative and prepares answers for the questions a
craft-focused interviewer is likely to ask.

---

## 1. Five-minute demo script

| Time | Action                                        | What to say                                                                                                          |
| ---- | --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| 0:00 | Open the app (local or deployed SPA)          | "This is a React SPA backed by an Express API and PostgreSQL. The same UI works on mobile."                          |
| 0:15 | Scroll the event dashboard                    | "Upcoming, non-deleted events only, ordered by start time. Sold-out and started events show a disabled Book button." |
| 0:30 | Register a new attendee                       | "Registration always creates a USER; the role cannot be escalated from the client."                                  |
| 0:50 | Search and filter                             | "Filters combine with AND and are reflected in the URL, so the view is shareable."                                   |
| 1:10 | Book 2 tickets                                | "The total is computed live; the server snapshots the unit price and decrements seats in a locked transaction."      |
| 1:40 | Try to overbook                               | "The API returns a typed 409 with requested/available details; no seats change."                                     |
| 2:00 | Open My Bookings and cancel                   | "Only the owner can cancel, only before start; seats return and a second cancel is rejected."                        |
| 2:40 | Log in as admin; create/edit/add seats/delete | "Admin routes are guarded on the server, not just hidden in the UI."                                                 |
| 4:00 | Show the repository                           | "The commit history shows failing tests before implementation. Each AI-assisted commit has a co-author trailer."     |
| 4:30 | Show CI and coverage                          | "Unit, integration against real Postgres, frontend, and Playwright all run in CI."                                   |
| 4:50 | Show `prompts/` and an ADR                    | "AI usage is fully disclosed and every major decision has a written rationale."                                      |

---

## 2. Architecture narrative (60 seconds)

> "It's a modular monolith with two deployables: a React SPA and an Express API.
> The API is layered: HTTP routes and Zod validation, application services, a
> framework-free domain, and Prisma repositories. The dependency rule points
> inward, so business rules are unit-testable without Express or a database.
> PostgreSQL holds users, events, and bookings. Booking locks the event row inside
> a transaction, checks start time and availability, snapshots the price, and
> inserts the booking. Cancellation locks the booking and the event, verifies
> ownership/status/start time, then returns the seats. Errors are typed and mapped
> to one envelope. The SPA uses TanStack Query for server state and React Router
> for routes; the production deployment puts the SPA and API on one origin via a
> rewrite, so the httpOnly JWT cookie is first-party."

---

## 3. TDD narrative

- "I started each slice with the smallest failing integration test, for example
  'rejects a booking above availability without changing seats'."
- "I committed the red test, then wrote the minimum service and repository code."
- "The concurrency test was the most valuable: it fired 20 parallel bookings at 5
  seats and asserted the invariant, not the interleaving. It caught a missing lock
  in cancellation."
- "I injected a Clock instead of sleeping, so past-event and cancellation-window
  tests are deterministic."
- "Coverage is a floor. Every business rule maps to a test; I did not chase 100%."

---

## 4. AI usage narrative

- "I used OpenCode/DeepSeek as a drafting and review partner: decomposing the
  brief, comparing stacks, generating test matrices, and scaffolding."
- "I wrote tests first, so AI output had a specification to satisfy. I rejected a
  patch that passed the happy path but broke the price snapshot."
- "Every AI-assisted commit carries a co-author trailer, and every session is
  exported verbatim to `prompts/`."
- "The job description says syntax is no longer the hard part. That matched my
  experience: the hard parts were requirements, invariants, and judging trade-offs."

---

## 5. Likely questions and answers

### Stack and design

**Why Node/TypeScript instead of Python or Ruby?**

> One language across API and SPA, end-to-end types, and a fast TDD loop with
> Vitest. The assessment allows it, and React is mandatory, so TypeScript reduces
> context switching. FastAPI was a close second on TDD ergonomics, but it loses
> the shared type story.

**Why Express and not NestJS?**

> The scope is ~15 endpoints. NestJS's DI/module ceremony would slow the
> red-green-refactor loop and add concepts without improving correctness. I
> enforced structure with layers, ports, and tests instead of a framework.

**Why Prisma 7?**

> Schema-first migrations, a readable model, and type-safe queries. v7 is current;
> v8 is RC, so I pinned 7.10.1. The trade-off is ESM-first setup and a driver
> adapter, which I planned for and documented.

**Why PostgreSQL and not SQLite?**

> The domain is relational and concurrency-sensitive. PostgreSQL gives me real
> constraints, `timestamptz`, and transactional conditional updates, so I can prove
> no-oversell rather than hope for it. SQLite would weaken that story.

**Why soft delete?**

> Deleting an event with bookings would either orphan or destroy history. Soft
> delete hides it from the catalogue and blocks bookings while keeping bookings
> readable. The code stays reserved, which is a deliberate trade-off.

### Booking and concurrency

**Walk me through a booking request.**

> Auth middleware resolves the user, Zod validates `tickets` as an integer ≥ 1,
> the service opens a transaction and runs one conditional `UPDATE` that decrements
> seats only when the event is not deleted, has not started, and has enough seats.
> If zero rows change, it reads the event to return a precise 404/409. Otherwise it
> inserts the booking with a price snapshot and commits. Errors roll back with no
> partial writes.

**How do you prevent overselling?**

> A single conditional `UPDATE ... WHERE seatsAvailable >= tickets` makes the
> check-and-decrement atomic per event. A naive read-then-write loses updates. I
> also have a DB check `seatsAvailable >= 0` as a backstop and a 20-request
> integration test that asserts successes × tickets + remaining seats = initial
> seats.

**How do you return precise errors with a conditional UPDATE?**

> A zero-row update means the guard failed; I then read the event and distinguish
> "not found/deleted", "started", "sold out", and "not enough seats". That keeps
> the concurrency invariant in one statement and still returns specific errors. If
> the transaction conflicts, Prisma raises `P2034`, which I retry a bounded number
> of times.

**How do you avoid deadlocks?**

> Mutations use guarded single-row updates rather than long read-then-write
> sequences. Cancellation touches the booking and then the event, always in that
> order, and transient `P2034`/`P2028` conflicts are retried a bounded number of
> times.

**What about two simultaneous cancellations?**

> The guarded transition `UPDATE booking ... WHERE status = 'CONFIRMED'` means
> exactly one request changes the row; the other sees zero rows and gets `409`.
> Seats are returned once, in the same transaction.

**Why snapshot the price?**

> The booking is a financial record. If an admin changes the event price, past
> bookings must not change. `unitPrice` and `totalPrice` are immutable.

**How do you handle time zones?**

> Input is ISO-8601 with an offset; storage is `timestamptz` UTC; the UI formats
> in the user's locale. Business checks use an injected `Clock`, so tests are
> deterministic.

### Auth and security

**JWT or sessions?**

> The brief asks for token-based auth, so JWT. I put it in an httpOnly cookie for
> the browser to resist XSS, and also accept Bearer for API clients/tests.
> Sessions would need shared storage and are outside the brief.

**Why not localStorage?**

> Any XSS can read it. httpOnly cookies are not readable by JavaScript. The
> trade-off is CSRF, which I mitigate with SameSite=Lax, an Origin check, and a
> same-origin production rewrite.

**How do you handle logout/revocation?**

> Logout clears the cookie. JWTs are stateless, so a stolen token remains valid
> until expiry; I kept the lifetime to 60 minutes. The upgrade path is a
> `tokenVersion` column checked on each request, or short access + rotating
> refresh tokens. I documented this rather than pretending it does not exist.

**How are passwords stored?**

> bcrypt with cost 12. I chose `bcryptjs` to avoid native build failures; Argon2id
> is the preferred production upgrade. Passwords are capped at 72 bytes because
> bcrypt truncates beyond that.

**How do you prevent privilege escalation?**

> Registration ignores any client `role` and always writes `USER`. Admin is created
> by a seed script. The role is read from the database on each authenticated
> request, and admin routes have a server-side role guard.

**How do you prevent IDOR?**

> Cancellation checks `booking.userId === authenticated user.id` and returns 403
> without leaking details. Admin role does not bypass ownership for cancellation.
> There is an explicit cross-user test.

**What about CSRF?**

> SameSite=Lax, Origin validation for cookie-authenticated state-changing requests,
> and same-origin deployment. Bearer requests are not CSRF-prone.

**What about SQL injection?**

> Prisma parameterises queries; any raw SQL uses tagged templates. Search treats
> `%` and `_` as text and has an injection test.

### Testing

**Why real PostgreSQL in integration tests?**

> The contract includes constraints, transactions, and atomic conditional updates. Mocking the DB
> would hide exactly the bugs that matter. I run migrations and truncate between
> tests.

**How do you keep tests isolated?**

> A dedicated test database, `TRUNCATE ... CASCADE` before each test, serial
> integration files, factories instead of shared fixtures, and an injected clock.

**What is your coverage?**

> Fill in the real number. The floor is 80% backend / 70% frontend, with domain
> ≥ 90%. I care more about the failure-mode matrix than the percentage.

**Show me a test you are proud of.**

> The concurrency test: 20 users, 5 seats, assert 5 successes, 15 conflicts, 0
> seats, and 5 bookings. It proves the invariant, not a scheduling order.

**Why not 100% coverage?**

> Diminishing returns and false confidence. Generated code, config, and trivial
> branches are excluded. Every business rule has a test.

### Frontend

**Why TanStack Query and not Redux?**

> Most state is server state: caching, invalidation, loading/error. Query handles
> it with less boilerplate. Auth and modal state are local. Redux would add
> ceremony without a benefit at this scale.

**How do you keep seat counts fresh after booking?**

> Mutations invalidate the event list/detail and bookings keys, so Query refetches.
> The server is the source of truth; the UI never decrements locally as if it were
> authoritative.

**How do you handle sold-out/started events?**

> The button is disabled with a reason, and the API enforces the same rules. The UI
> is a convenience, not the security boundary.

**How is the app accessible?**

> Labels, `aria-describedby`, visible focus, keyboard-operable dialog with focus
> trap and Escape, live regions for errors, text + colour status badges, and a
> 375 px responsive check.

### Operations

**How do you deploy?**

> GitHub Actions runs lint, typecheck, tests against Postgres, builds, and E2E.
> Vercel hosts the SPA; Render hosts the API and PostgreSQL. Vercel rewrites
> `/api/*` to the API so the cookie is first-party. Render runs
> `prisma migrate deploy` before start.

**How do you roll back?**

> Promote the previous Vercel/Render deploy. Migrations are backward-compatible;
> destructive changes use a two-phase migration. Render PostgreSQL backups/PITR
> are the data recovery path when enabled.

**How do you monitor it?**

> Structured pino logs with request IDs, a `/api/health` DB ping, and generic 500s
> to clients. Metrics/tracing are documented future work.

**How would you scale to 1M users?**

> Keyset pagination, trigram indexes, read replicas for search, a queue for hot
> events, and possibly a queue or sharded counter. The current conditional update
> is per-event row, so contention is partitioned. I would measure before adding
> infrastructure.

### Process and AI

**Show me your TDD history.**

> `git log --oneline` shows `test:` commits before `feat:` commits per slice. The
> failing test is committed first where practical.

**How did you use AI?**

> See the narrative above. Specific tools, prompts, and mistakes are in
> `docs/10-ai-usage.md` and the full sessions in `prompts/`.

**What did AI get wrong?**

> Give a real example: version-specific Prisma 7 setup, a missing lock in
> cancellation, or a test that passed for the wrong reason. Explain how you caught
> it.

**Why should we hire you?**

> Tie to the values: quality with pragmatism, extreme ownership, proactive
> collaboration, pursuit of mastery, effective feedback, client success. Use the
> project as evidence, not adjectives.

---

## 6. Trade-offs to acknowledge (shows maturity)

- No refresh-token rotation or revocation in the MVP.
- Soft delete instead of hard delete/restore.
- Offset pagination, not keyset.
- No shared contracts package; OpenAPI + mirrored Zod schemas.
- No caching layer or background jobs.
- bcrypt instead of Argon2id.
- Single-region deployment; free-tier cold starts.
- Admin UI is functional, not elaborate.

For each, state the reason, the cost, and the upgrade path. Never pretend there is
no trade-off.

---

## 7. Questions to ask the interviewer

- How do teams at Incubyte balance TDD with delivery pressure?
- What does pairing look like day to day?
- How are interns assigned to projects and mentors?
- What does "extreme ownership" look like for an apprentice?
- How does the team use AI in code review and design?
- What would make an apprentice successful in the first 30 days?

---

## 8. Red flags to avoid

- Claiming AI wrote nothing, or that you wrote everything without verification.
- Being unable to explain a line in your own repo.
- Hand-waving concurrency ("the database handles it").
- Saying "100% coverage means no bugs".
- Criticising the brief instead of stating assumptions and decisions.
- Hiding the deployment failure or the cut features.
