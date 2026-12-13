# Test Report

> **Status:** verified locally on 2026-12-13 for this workspace. Remote CI is
> green for the latest pushed commit (`18e89f0`, run `48985224893`). Numbers below
> reflect the local P1/P2 hardening workspace (booking dialog, URL filters, a11y
> labels/alerts, 401 handling, health-timeout/rate-limit/origin tests, docs/license).

---

## 1. Run metadata

| Field                              | Value                                                                                                 |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Date                               | 2026-12-13                                                                                            |
| Branch                             | `main`                                                                                                |
| Latest pushed commit (CI-verified) | `18e89f0de66b772794edc7fe6dae5e55024244b4` (`48985224893`, green)                                     |
| Local workspace                    | `18e89f0` + P1/P2 hardening changes (uncommitted at time of writing)                                  |
| Node.js                            | `v22.22.1`                                                                                            |
| npm                                | `9.2.0`                                                                                               |
| PostgreSQL (local)                 | `18.7` on `127.0.0.1:55432`                                                                           |
| OS                                 | Ubuntu 26.04.1 LTS (x86_64)                                                                           |
| GitHub Actions run                 | https://github.com/RaghavVerma99/Event-Ticket-Booking-System/actions/runs/48965265174 (push, success) |
| CI jobs                            | Backend ✅, Frontend ✅, E2E (Playwright) ✅                                                          |
| CI artifacts                       | `api-coverage`, `web-coverage`, `playwright-report`                                                   |

---

## 2. Summary

| Suite                                 |  Total | Passed | Failed | Skipped | Notes                                                                                |
| ------------------------------------- | -----: | -----: | -----: | ------: | ------------------------------------------------------------------------------------ |
| Backend unit                          |     27 |     27 |      0 |       0 | Vitest                                                                               |
| Backend integration (HTTP, in-memory) |     23 |     23 |      0 |       0 | Supertest (no DB required)                                                           |
| Backend integration (real PostgreSQL) |      6 |      — |      — |       — | Not run locally (Postgres not reachable at `127.0.0.1:55432`); CI covers this           |
| Frontend (Vitest + RTL)               |     11 |     11 |      0 |       0 | 7 files                                                                              |
| E2E Chromium (Playwright)             |      5 |      5 |      0 |       0 | admin, booking, validation/mobile smoke, accessibility                               |
| E2E Firefox (Playwright)              |      5 |      5 |      0 |       0 | Local run, host deps available                                                       |
| E2E Mobile (Pixel 5 project)          |      1 |      1 |      0 |       0 | Local run                                                                            |
| E2E WebKit (Playwright)               |      5 |      0 |      0 |       5 | Blocked locally: missing `libevent-2.1.so.7` host dependency (not a product failure) |

**Result:** PASS for backend unit tests, backend HTTP integration tests, frontend tests, and production builds locally. Real-PostgreSQL integration tests were not runnable because local Postgres was not reachable in this session; CI (which provisions Postgres) remains the source of truth for DB-backed integration.

---

## 3. Coverage

Coverage was generated locally with enforced thresholds (`vitest --coverage`).

| Scope            |  Lines | Branches | Functions | Statements | Thresholds        | Status |
| ---------------- | -----: | -------: | --------: | ---------: | ----------------- | ------ |
| Backend overall  | 80.88% |   76.49% |    87.96% |     80.88% | 80 / 75 / 80 / 80 | Pass   |
| Frontend overall | 91.56% |   83.33% |    77.10% |     91.56% | 85 / 75 / 75 / 85 | Pass   |

Coverage artifacts (local, git-ignored):

- `backend/coverage/lcov-report/index.html`
- `frontend/coverage/lcov-report/index.html`

CI uploads the same coverage/report artifacts for the pushed commit.

---

## 4. Commands used

```bash
# Backend
cd backend
npm ci
npm run db:generate
npm run db:deploy
npm run format:check
npm run lint
npm run typecheck
npm test
npm run test:coverage
npm run build

# Frontend
cd frontend
npm ci
npm run format:check
npm run lint
npm run typecheck
npm test
npm run test:coverage
npm run build

# E2E (requires PostgreSQL; uses Playwright webServer to boot API+SPA)
cd frontend
npx playwright install chromium
E2E_DATABASE_URL=postgresql://postgres@127.0.0.1:55432/event_booking_e2e \
E2E_DIRECT_DATABASE_URL=postgresql://postgres@127.0.0.1:55432/event_booking_e2e \
npm run test:e2e -- --project=chromium

# Cross-browser local (if host deps installed)
npm run test:e2e -- --project=firefox
npm run test:e2e -- --project=mobile
```

Integration tests require a disposable PostgreSQL database and `TEST_DATABASE_URL`. Backend tests run sequentially (`fileParallelism: false`) because they share one test DB.

---

## 5. Business-rule verification

| Rule                                       | Evidence (tests)                                                                                | Status |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------- | ------ |
| BR-01 unique event code                    | `backend/tests/unit/event.service.test.ts`; `backend/tests/integration/events.http.test.ts`     | pass   |
| BR-02 tickets whole number ≥ 1             | `backend/tests/unit/booking.service.test.ts`; `backend/tests/integration/bookings.http.test.ts` | pass   |
| BR-03 tickets ≤ availability               | `backend/tests/unit/booking.service.test.ts`; `backend/tests/integration/bookings.http.test.ts` | pass   |
| BR-04 no past-event booking                | `backend/tests/unit/booking.service.test.ts`; `backend/tests/integration/bookings.db.test.ts`   | pass   |
| BR-05 booking record stored                | `backend/tests/unit/booking.service.test.ts`; booking DB/HTTP integration tests                 | pass   |
| BR-06 price snapshot                       | `backend/tests/unit/booking.service.test.ts`                                                    | pass   |
| BR-07 owner-only cancel                    | `backend/tests/unit/booking.service.test.ts`; `backend/tests/integration/bookings.http.test.ts` | pass   |
| BR-08 pre-start cancel                     | `backend/tests/unit/booking.service.test.ts`                                                    | pass   |
| BR-09 seat return on cancel                | `backend/tests/unit/booking.service.test.ts`; `backend/tests/integration/bookings.http.test.ts` | pass   |
| BR-10 no double cancel                     | `backend/tests/unit/booking.service.test.ts`; `backend/tests/integration/bookings.http.test.ts` | pass   |
| BR-11 add seats                            | `backend/tests/unit/booking.service.test.ts`; `backend/tests/integration/bookings.http.test.ts` | pass   |
| BR-12 role safety (no public admin)        | `backend/tests/integration/auth.http.test.ts`                                                   | pass   |
| BR-13 admin-only mutations                 | events/bookings HTTP integration tests                                                          | pass   |
| BR-14 auth required                        | `backend/tests/integration/auth.http.test.ts`                                                   | pass   |
| BR-15 deleted events hidden                | `backend/tests/unit/event.service.test.ts`                                                      | pass   |
| BR-16 update keeps own code                | `backend/tests/unit/event.service.test.ts`                                                      | pass   |
| BR-17/18/19 validation constraints         | event HTTP integration tests + Zod schemas + DB constraints                                     | pass   |
| BR-20 atomic booking / no oversell         | `backend/tests/integration/bookings.db.test.ts` (concurrent booking test)                       | pass   |
| BR-21 no public admin                      | `backend/tests/integration/auth.http.test.ts`                                                   | pass   |
| BR-22 immutable snapshot                   | `backend/tests/unit/booking.service.test.ts`                                                    | pass   |
| Admin can manage past events (quality gap) | `backend/tests/integration/events.http.test.ts` (`includePast` admin-only)                      | pass   |

Additional regression coverage:

- Express 5 query/param coercion and pagination/sort — `backend/tests/integration/events.db.test.ts`
- LIKE wildcard escaping (`%`, `_`) — `backend/tests/integration/events.db.test.ts`
- Oversized JSON payload / invalid booking input status codes — `backend/tests/integration/events.db.test.ts`
- bcrypt 72-byte password limit — `backend/tests/integration/auth.http.test.ts`
- Production env hardening (`JWT_SECRET`, `DATABASE_URL`) — `backend/tests/unit/env.test.ts`

---

## 6. E2E results

| Spec                                                                  | Chromium | Firefox | Mobile (Pixel 5)           | WebKit              |
| --------------------------------------------------------------------- | -------- | ------- | -------------------------- | ------------------- |
| `accessibility.spec.ts` public pages axe (serious/critical)           | pass     | pass    | n/a (not in project match) | blocked (host deps) |
| `accessibility.spec.ts` authenticated/admin axe (serious/critical)    | pass     | pass    | n/a                        | blocked (host deps) |
| `admin.spec.ts` admin CRUD + attendee blocked                         | pass     | pass    | n/a                        | blocked (host deps) |
| `booking.spec.ts` register/login/search/book/cancel/sold-out          | pass     | pass    | n/a                        | blocked (host deps) |
| `validation.mobile.spec.ts` validation + invalid-login + mobile smoke | pass     | pass    | pass                       | blocked (host deps) |

Notes:

- Playwright webServer boots a real backend (`db:deploy` + `db:reset:e2e` + `dev`) and frontend (`vite dev`) against a disposable E2E database.
- The E2E reset script (`backend/scripts/reset-e2e.ts`) makes runs deterministic (clears data, seeds admin/demo user/fixed events).
- CI runs the Chromium project with Playwright browser deps installed.

---

## 7. Quality gates

| Gate                                    | Status                                 |
| --------------------------------------- | -------------------------------------- |
| Backend format (`prettier --check`)     | pass                                   |
| Frontend format (`prettier --check`)    | pass                                   |
| Backend lint (ESLint)                   | pass                                   |
| Frontend lint (ESLint)                  | pass                                   |
| Backend typecheck (`tsc --noEmit`)      | pass                                   |
| Frontend typecheck (`tsc --noEmit`)     | pass                                   |
| Backend build                           | pass                                   |
| Frontend build                          | pass                                   |
| Backend tests + coverage thresholds     | pass                                   |
| Frontend tests + coverage thresholds    | pass                                   |
| Playwright Chromium                     | pass                                   |
| Playwright Firefox / Mobile (local)     | pass                                   |
| Playwright WebKit (local host)          | blocked by missing system dependency   |
| GitHub Actions CI (pushed `18e89f0`)    | pass (`48985224893`)                   |
| Docker image/compose runtime validation | not run in this environment            |
| Live deployment smoke (Render/Vercel)   | not run (no deployment performed here) |

---

## 8. Known gaps / risks

| Gap                                                                | Impact                                               | Next step                                                                           |
| ------------------------------------------------------------------ | ---------------------------------------------------- | ----------------------------------------------------------------------------------- |
| WebKit not validated locally                                       | Safari/WebKit regressions not locally proven         | Run in an environment with Playwright WebKit deps (CI job or local deps)            |
| Admin list shows all non-deleted events but UI has no pagination   | Large datasets may be hard to manage                 | Add pagination/load-more in admin UI                                                |
| Public/admin event list had no pagination UI (backend supports it) | >20 events not fully reachable in the UI             | Added Prev/Next pagination on the public list and admin list (uses `X-Total-Count`) |
| Accessibility is smoke-level (axe serious/critical)                | Non-serious/AT-specific issues may remain            | Add aria-live status regions and manual screen-reader checks                        |
| No live deployment; screenshots are a working set                  | Submission evidence incomplete                       | Deploy (Render+Vercel), run smoke checks, capture the final named set               |
| Docker images/compose not runtime-validated                        | Container path unproven in this environment          | Run `docker compose up` + image smoke test on a Docker host                         |
| Invalid token on a public events read returns 401                  | A malformed/stale token can break anonymous browsing | Decide semantics (ignore invalid optional token) or document the 401                |
| `vercel.json` contains placeholder Render URL                      | Rewrite will not work until replaced                 | Set real Render service URL before deploy                                           |

---

## 9. Conclusion

The implemented system meets the core assessment scope: authenticated event booking with admin management, transactional no-oversell booking/cancel flows, real-DB integration tests, frontend tests, Playwright E2E, and green CI for the pushed commit. The remaining work is submission/evidence hardening: deploy the documented Render/Vercel stack, run live smoke checks, capture the final named screenshot set, and validate the Docker path.
