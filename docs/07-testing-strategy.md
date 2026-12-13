# 07 — Testing Strategy

**Philosophy:** tests are the executable specification. Coverage is a floor, not
the goal. Every business rule must be provable without reading the implementation.

> **Current status (2026-12-12):** backend unit + real-PostgreSQL integration,
> frontend RTL, and Playwright E2E specs are implemented. Coverage thresholds are
> enforced in Vitest configs. CI runs backend/frontend/e2e jobs. This document keeps
> the original target matrix; see [`test-report.md`](test-report.md) for verified
> counts and latest evidence.

---

## 1. Test pyramid

```mermaid
flowchart TB
  E2E["E2E · Playwright · 5 journeys"] --> INT
  INT["Integration · Supertest + real PostgreSQL · 29 tests"] --> UNIT
  UNIT["Unit · Vitest · domain + validators/middleware · 27 tests"]
  FE["Frontend · Vitest + RTL · 11 tests"]
```

| Layer       | What it proves                                              | Speed        | Isolation                        |
| ----------- | ----------------------------------------------------------- | ------------ | -------------------------------- |
| Unit        | Domain rules, normalisers, query builders                   | milliseconds | No I/O                           |
| Integration | HTTP contract, auth, persistence, constraints, transactions | seconds      | Real Postgres, fresh DB per test |
| Frontend    | Rendering, form validation, disabled states, error handling | fast         | fetch stubs, no real API         |
| E2E         | The user journeys actually work together                    | slow         | Full stack + seeded DB           |

Target (original): **90–130 meaningful tests**. Current verified total is **72 automated tests** (56 backend + 11 frontend + 5 E2E), with every BR-xx covered by at least one automated test or documented manual check.

---

## 2. TDD workflow

```text
RED     Write one failing test for the next behaviour.
        Run only that test; confirm the failure message is the expected one.
GREEN   Write the minimum production code to pass.
        Run the test file; then the full suite.
REFACTOR Remove duplication, improve names, extract seams. Keep tests green.
COMMIT  test: ...  →  feat: ...  →  refactor: ...
```

**Rules**

- A test must fail for the right reason before implementation. A typo-driven red
  does not count.
- One behaviour per test; one reason to fail.
- Test names read as sentences: `rejects a booking above availability without
changing seats`.
- No sleeps. Inject a `Clock` for time-dependent rules.
- No mocking the database for integration tests; the database is part of the
  contract.
- No snapshot tests for business output.

### Example: overbooking (red → green → refactor)

**Red**

```ts
it("rejects a booking above availability without changing seats", async () => {
  const event = await createEvent({ seatsAvailable: 3, price: 500 });
  const user = await createUser();

  const res = await request(app)
    .post(`/api/events/${event.id}/book`)
    .set("Authorization", `Bearer ${tokenFor(user)}`)
    .send({ tickets: 4 });

  expect(res.status).toBe(409);
  expect(res.body.error.code).toBe("TICKETS_EXCEED_AVAILABILITY");
  expect(res.body.error.details).toEqual({ requested: 4, available: 3 });

  const after = await prisma.event.findUniqueOrThrow({
    where: { id: event.id },
  });
  expect(after.seatsAvailable).toBe(3);
  expect(await prisma.booking.count({ where: { eventId: event.id } })).toBe(0);
});
```

**Green** — lock the event row, check availability, throw a typed conflict,
never write.

**Refactor** — extract `assertBookable(event, tickets, now)` into the domain and
reuse it from the service; the integration test stays unchanged.

---

## 3. Test environment

### Backend projects

Use two Vitest projects so unit tests stay fast and integration tests stay
serialised:

```ts
// backend/vitest.config.ts
export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: "unit",
          environment: "node",
          include: ["tests/unit/**/*.test.ts"],
        },
      },
      {
        test: {
          name: "integration",
          environment: "node",
          include: ["tests/integration/**/*.test.ts"],
          setupFiles: ["tests/helpers/setup.ts"],
          fileParallelism: false, // truncation-based isolation
          hookTimeout: 30_000,
        },
      },
    ],
  },
});
```

### Database isolation

- Dedicated `TEST_DATABASE_URL`; never point tests at development data.
- Global setup runs `prisma migrate deploy` (tests the real migrations).
- Before each test: `TRUNCATE bookings, events, users RESTART IDENTITY CASCADE`.
- Integration files run serially to avoid cross-file truncation races.
- Factories create only what a test needs; no shared mutable fixtures.

### Deterministic time

The application depends on a `Clock` port:

```ts
export interface Clock {
  now(): Date;
}
export const systemClock: Clock = { now: () => new Date() };
```

Integration tests inject a fixed clock, so "past event" and "cancellation window"
tests need no sleeps and cannot flake at midnight. Business checks compare
`event.startsAt` to `clock.now()` in the service; the atomic conditional update
only serialises concurrent writes.

### Password hashing in tests

Use a low bcrypt cost (4) via `BCRYPT_ROUNDS=4` in the test environment. Production
uses 12. The auth contract is unchanged; only the work factor differs.

---

## 4. Backend unit test matrix

| Area                      | Tests                                                                                |
| ------------------------- | ------------------------------------------------------------------------------------ |
| `normaliseCode`           | trims, uppercases, preserves `-`/`_`, rejects empty/invalid                          |
| `normaliseEmail`          | trims, lowercases, rejects invalid                                                   |
| `canBook`                 | future/now/past, sold out, exactly available, above available, 0/negative/fractional |
| `calculateTotal`          | price × tickets, zero price, large values                                            |
| `canCancel`               | owner vs non-owner, confirmed vs cancelled, before vs after start                    |
| `buildEventWhere`         | each filter alone, combinations, date/price ranges, text escaping                    |
| `mapEvent` / `mapBooking` | no password hash, correct date serialisation, event summary                          |
| Error mapping             | Zod → 400, P2002 → 409, P2025 → 404, unknown → 500                                   |

---

## 5. Backend integration test matrix

### Auth

| Test                                        | Expected                                     |
| ------------------------------------------- | -------------------------------------------- |
| Register valid                              | 201, user role USER, cookie set, token works |
| Register duplicate email (case-insensitive) | 409 `EMAIL_TAKEN`                            |
| Register invalid email/password             | 400 `VALIDATION_ERROR`, details per field    |
| Register with `role: ADMIN`                 | 201, role remains USER                       |
| Login valid                                 | 200, token + cookie                          |
| Login wrong password / unknown email        | 401 generic `INVALID_CREDENTIALS`            |
| Me with cookie                              | 200                                          |
| Me with Bearer                              | 200                                          |
| Me with tampered/expired token              | 401 `INVALID_TOKEN`                          |
| Me without auth                             | 401 `UNAUTHENTICATED`                        |
| Logout                                      | 204, cookie cleared                          |
| Admin seed                                  | idempotent; second run does not duplicate    |

### Events

| Test                              | Expected                                 |
| --------------------------------- | ---------------------------------------- |
| List upcoming only                | excludes past and soft-deleted           |
| List ordering                     | `startsAt` asc; sort overrides           |
| Pagination                        | headers correct; page beyond last → `[]` |
| Search each filter                | name, venue, category, date, price       |
| Search combined                   | AND semantics                            |
| Search case-insensitive           | `SUMMIT` matches `summit`                |
| Inverted range                    | 400 `INVALID_RANGE`                      |
| Create valid (admin)              | 201, UUID, uppercase code                |
| Create as attendee                | 403 `FORBIDDEN`                          |
| Create as anonymous               | 401                                      |
| Duplicate code (case-insensitive) | 409 `EVENT_CODE_TAKEN`                   |
| Update own code                   | 200                                      |
| Update to another event's code    | 409, unchanged                           |
| Update partial body               | other fields unchanged                   |
| Update unknown/deleted            | 404                                      |
| Add seats (admin)                 | 200, availability increases              |
| Add seats invalid/attendee        | 400 / 403                                |
| Delete (admin)                    | 204, hidden from list/search/detail      |
| Delete twice                      | 404                                      |
| Delete as attendee                | 403                                      |

### Bookings

| Test                                           | Expected                                               |
| ---------------------------------------------- | ------------------------------------------------------ |
| Book valid                                     | 201, total snapshot, seats decrease, booking persisted |
| Book exact availability                        | 201, seats 0                                           |
| Book above availability                        | 409, seats unchanged                                   |
| Book 0 / negative / fractional / string / null | 400 `INVALID_TICKETS`, seats unchanged                 |
| Book past event                                | 409 `EVENT_STARTED`, no booking                        |
| Book sold out                                  | 409 `SOLD_OUT`                                         |
| Book deleted/unknown event                     | 404                                                    |
| Book unauthenticated                           | 401                                                    |
| Price change after booking                     | snapshot unchanged                                     |
| My bookings isolation                          | user A sees only A                                     |
| My bookings empty                              | 200 `[]`                                               |
| Cancel own before start                        | 200, seats returned, `cancelledAt` set                 |
| Cancel non-owner                               | 403, unchanged                                         |
| Cancel after start                             | 409 `EVENT_STARTED`, seats unchanged                   |
| Cancel twice                                   | 409 `BOOKING_ALREADY_CANCELLED`, seats unchanged       |
| Cancel unknown                                 | 404                                                    |
| Cancel unauthenticated                         | 401                                                    |
| Concurrent bookings                            | no oversell; successes × tickets + remaining = initial |
| Concurrent double-cancel                       | exactly one success, one 409, seats returned once      |

### Cross-cutting

| Test                                                          | Expected                          |
| ------------------------------------------------------------- | --------------------------------- |
| Malformed JSON                                                | 400                               |
| Body > 100 kb                                                 | 413                               |
| Malformed UUID                                                | 400                               |
| SQL injection string in search                                | treated as text, no error         |
| XSS string in event name                                      | stored, returned escaped by React |
| Origin mismatch on cookie POST                                | 403                               |
| Rate limit (test env disabled; dedicated unit of the limiter) | 429 when enabled                  |

---

## 6. Concurrency test (the differentiator)

```ts
it("never oversells when many users book the last seats", async () => {
  const event = await createEvent({ seatsAvailable: 5, price: 100 });
  const users = await Promise.all(
    Array.from({ length: 20 }, () => createUser()),
  );

  const results = await Promise.all(
    users.map((user) =>
      request(app)
        .post(`/api/events/${event.id}/book`)
        .set("Authorization", `Bearer ${tokenFor(user)}`)
        .send({ tickets: 1 }),
    ),
  );

  const success = results.filter((r) => r.status === 201).length;
  const conflicts = results.filter((r) => r.status === 409).length;

  expect(success).toBe(5);
  expect(conflicts).toBe(15);
  expect(await prisma.booking.count({ where: { eventId: event.id } })).toBe(5);

  const after = await prisma.event.findUniqueOrThrow({
    where: { id: event.id },
  });
  expect(after.seatsAvailable).toBe(0);
  expect(success * 1 + after.seatsAvailable).toBe(5);
});
```

Notes:

- Ensure the pg pool has at least 20 connections in the test environment, or
  lower the request count to the pool size.
- Run this test against real PostgreSQL, not a mock.
- Assert the **invariant**, not the interleaving. Scheduling is not deterministic.
- If the test is flaky, the lock or transaction boundary is wrong — fix the code,
  not the test.

---

## 7. Frontend test matrix

| Area           | Tests                                                                          |
| -------------- | ------------------------------------------------------------------------------ |
| Auth forms     | required fields, invalid email, short password, server error, redirect         |
| Auth provider  | hydrates from `/auth/me`, clears on 401, guards routes                         |
| Event card     | renders fields, disables Book when sold out/started, shows reason              |
| Event list     | loading skeleton, empty state, error state, retry                              |
| Filters        | updates URL params, clears filters, preserves other params                     |
| Booking dialog | min/max quantity, live total, inline 409, focus trap, Escape                   |
| My bookings    | status badge, cancel visible only when eligible, optimistic/invalidated update |
| Admin guard    | attendee redirected, admin allowed                                             |
| Admin forms    | validation, duplicate code error, add-seats success, delete confirm            |
| Accessibility  | labels, `aria-describedby`, keyboard flow, axe smoke                           |
| Formatting     | INR and date rendering                                                         |

Use MSW handlers that mirror the real error envelope, so components are tested
against the same shapes the API produces.

---

## 8. E2E journeys (Playwright)

| #      | Journey                                      | Assertions                                    |
| ------ | -------------------------------------------- | --------------------------------------------- |
| E2E-01 | Register → browse → search → book → cancel   | seat count changes, booking status updates    |
| E2E-02 | Login → book sold-out event                  | button disabled with reason; no request fired |
| E2E-03 | Admin creates → edits → adds seats → deletes | catalogue reflects each step                  |
| E2E-04 | Attendee cannot open `/admin`                | redirected with a message                     |
| E2E-05 | Validation and server errors                 | inline messages, input preserved              |
| E2E-06 | Mobile viewport smoke                        | core flow usable at 375 px                    |

Setup:

- `playwright.config.ts` uses `webServer` to start API + SPA.
- Seed deterministic data through the API or a test-only seed script.
- Use `storageState` for authenticated journeys after one real login.
- `trace: "on-first-retry"`, screenshots on failure, video retained on failure.
- Run Chromium in CI; mobile smoke runs locally/CI as configured. Run all three
  browsers locally before submission if time allows.

---

## 9. Security and accessibility tests

### Security

- **AuthZ matrix:** anonymous / attendee / admin × every route.
- **IDOR:** user B cannot read or cancel user A's booking.
- **Privilege escalation:** register with `role: ADMIN`; tamper with JWT role;
  expired token; malformed signature.
- **CSRF:** cookie-authenticated POST with a foreign `Origin` → 403.
- **Injection:** search terms `%`, `_`, `'; DROP TABLE` are treated as text.
- **XSS:** event name `<img src=x onerror=...>` is stored but rendered as text.
- **Rate limiting:** unit-test the limiter configuration; keep it disabled in the
  general test environment to avoid cross-test interference.

### Accessibility

- Playwright + axe on the dashboard, booking dialog, and admin form.
- Manual: tab order, visible focus, Escape closes dialog, labels announced,
  errors announced via `aria-live`.
- Contrast checked against WCAG AA.

---

## 10. Coverage and quality gates

| Gate                      | Target threshold                |
| ------------------------- | ------------------------------- |
| Backend lines             | ≥ 80%                           |
| Backend branches          | ≥ 75%                           |
| Domain folder             | ≥ 90%                           |
| Frontend lines/branches   | ≥ 70%                           |
| Integration tests         | 100% pass against PostgreSQL 18 |
| E2E critical paths        | 100% pass                       |
| Typecheck / lint / format | clean                           |
| Build                     | succeeds                        |

Exclude from coverage: `src/generated/prisma/**`, config, type-only files,
`main.tsx`, and test helpers.

Coverage is reviewed for **untested rules**, not just the percentage. A file with
100% coverage and no failure-mode tests is not done. Vitest enforces coverage
thresholds locally and in CI; CI also uploads coverage reports.

---

## 11. CI pipeline integration

```text
install → generate Prisma client → migrate test DB
        → lint → format check → typecheck
        → unit → integration → coverage threshold
        → frontend tests → build
        → Playwright (critical paths)
        → upload coverage + Playwright report
```

The pipeline is defined in [`08-devops-delivery.md`](08-devops-delivery.md).
A red pipeline blocks merge/deploy.

---

## 12. Test report

Populate [`test-report.md`](test-report.md) after each full run with:

- Date, commit SHA, environment (local/CI), Node/Postgres versions.
- Commands and pass/fail/skip counts per suite.
- Coverage table with thresholds.
- E2E results and browser matrix.
- CI run URL and artifacts.
- Known gaps and why they are acceptable.

---

## 13. Flakiness and anti-patterns

| Anti-pattern                             | Why it hurts                      | Do instead                                |
| ---------------------------------------- | --------------------------------- | ----------------------------------------- |
| `sleep(1000)` to wait for time           | Slow and flaky                    | Inject `Clock`; use fake timers           |
| Mocking the DB in integration tests      | Hides constraint/transaction bugs | Real PostgreSQL                           |
| Shared fixtures mutated across tests     | Order-dependent failures          | Factories + truncate per test             |
| Testing private methods                  | Couples tests to implementation   | Test through the public seam              |
| Snapshotting whole pages                 | Noisy, ignores intent             | Assert specific accessible text           |
| Asserting exact error strings everywhere | Brittle                           | Assert stable `code` + key details        |
| Chasing 100% coverage                    | Diminishing returns               | Cover rules and failure modes             |
| Retrying a flaky test                    | Hides a real race                 | Fix the race; retries only for E2E traces |

---

## 14. Business-rule traceability

| Rule                       | Primary tests                                         |
| -------------------------- | ----------------------------------------------------- |
| BR-01 unique code          | unit normaliser; integration create/update duplicate  |
| BR-02 tickets ≥ 1 integer  | unit `canBook`; integration invalid-ticket matrix     |
| BR-03 tickets ≤ available  | unit `canBook`; integration overbooking + concurrency |
| BR-04 no past booking      | unit `canBook`; integration past-event                |
| BR-05 booking record       | integration book success                              |
| BR-06 price snapshot       | unit total; integration price-change-after-booking    |
| BR-07 owner-only cancel    | integration non-owner                                 |
| BR-08 pre-start cancel     | unit `canCancel`; integration after-start             |
| BR-09 seat return          | integration cancel success                            |
| BR-10 no double cancel     | integration double-cancel + concurrent cancel         |
| BR-11 add seats            | integration admin/invalid                             |
| BR-12 role safety          | integration register-as-admin                         |
| BR-13 admin-only mutations | integration authZ matrix                              |
| BR-14 auth required        | integration 401 matrix                                |
| BR-15 deleted hidden       | integration delete → list/search/book                 |
| BR-16 update self-code     | integration update own code                           |
| BR-17 price non-negative   | unit schema; integration validation                   |
| BR-18 seats non-negative   | DB constraint test + validation                       |
| BR-19 required fields      | integration validation matrix                         |
| BR-20 atomic booking       | concurrency test + transaction rollback test          |
| BR-21 no public admin      | integration register role                             |
| BR-22 immutable snapshot   | integration price change                              |
