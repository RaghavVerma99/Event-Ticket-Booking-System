# 02 — Delivery Plan (72 Hours)

**Window:** 2026-12-10 (evening) → 2026-12-13, 22:00 IST
**Capacity assumed:** ~30–36 focused hours, solo, with AI assistance
**Strategy:** thin vertical slices, tests first, deploy early, document continuously.

---

## 1. Planning principles

1. **Breadth before depth, then depth where it counts.** Get a deployable walking
   skeleton on day 1, then invest in booking correctness and UI quality.
2. **One vertical slice at a time.** Each slice includes schema, repository,
   service, route, tests, and (where relevant) UI.
3. **Tests are the specification.** No production code without a failing test,
   except trivial configuration.
4. **Commit every 30–60 minutes.** Small commits narrate the journey and preserve
   red-green-refactor evidence.
5. **Deploy early.** A live URL found on day 2 is worth more than a perfect local
   build found at 21:55 on day 3.
6. **Hard cut lines.** If a Should/Could item threatens a Must or the deadline,
   drop it without guilt.
7. **Compliance is continuous.** Export AI sessions daily; add co-author trailers
   as commits happen, never in a bulk rewrite.

---

## 2. Milestones and timeboxes

| ID        | Milestone     |     Time | Depends on | Exit criteria                                                                                                                                          |
| --------- | ------------- | -------: | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| M0        | Foundation    |      3 h | —          | Repo, Node pin, Docker Postgres, env validation, Express app factory, `/api/health`, lint/typecheck/test scripts, CI skeleton, first deploy smoke test |
| M1        | Auth slice    |      4 h | M0         | Register, login, logout, me, JWT cookie + Bearer, RBAC middleware, admin seed, integration tests                                                       |
| M2        | Events slice  |      5 h | M1         | Create/update/soft-delete, upcoming list, detail, multi-filter search, duplicate-code handling, tests                                                  |
| M3        | Booking slice |      5 h | M2         | Book, my bookings, cancel, add seats, price snapshot, atomic transaction, no-oversell concurrency test                                                 |
| M4        | Attendee SPA  |      7 h | M3         | Register/login, event dashboard, search/filter, booking dialog, my bookings, states, responsive shell                                                  |
| M5        | Admin SPA     |      3 h | M4         | Admin route guard, event table, create/edit/delete forms, add-seats action                                                                             |
| M6        | Quality pass  |      3 h | M5         | Playwright critical paths, a11y pass, empty/error polish, mobile check, performance sanity                                                             |
| M7        | Ship          |      3 h | M6         | CI green, deployment live, README + screenshots, test report, prompts exported, submission checklist                                                   |
| **Total** |               | **33 h** |            | **~3 h contingency within the 72-hour window**                                                                                                         |

### Day-by-day

#### Day 0 — 10 Dec (evening, 3 h)

- Confirm assumptions (deadline, stack, public reads).
- Read this plan; initialise repo; pin Node 24; add `.gitignore`, `.editorconfig`.
- Add `docker-compose.yml` + test database init.
- Add `.env.example` and typed env validation.
- Scaffold backend app factory and `/api/health` test-first.
- Add frontend Vite shell and Tailwind.
- Add CI skeleton (lint, typecheck, tests, build).
- **Export the planning session to `prompts/` before stopping.**

#### Day 1 — 11 Dec (10 h)

- 09:00–12:00 — Auth slice (M1): register, login, JWT, cookie, me, RBAC, seed.
- 12:00–13:00 — Break / buffer.
- 13:00–18:00 — Events slice (M2): CRUD, list, search, duplicate rules.
- 18:00–19:00 — Break.
- 19:00–22:00 — Booking slice (M3): book, cancel, my bookings, add seats,
  concurrency test.
- 22:00–22:30 — Export AI sessions, update test report, push.

#### Day 2 — 12 Dec (10 h)

- 09:00–13:00 — Attendee SPA part 1: auth pages, API client, query setup, event list.
- 13:00–14:00 — Break.
- 14:00–18:00 — Attendee SPA part 2: search/filter, booking dialog, my bookings,
  states, responsive polish.
- 18:00–19:00 — Break.
- 19:00–22:00 — Admin SPA (M5) + start E2E.
- 22:00–22:30 — Export AI sessions, update test report, push.

#### Day 3 — 13 Dec (10 h)

- 09:00–12:00 — E2E critical paths, a11y, bug fixes, performance sanity.
- 12:00–13:00 — Break.
- 13:00–16:00 — Deployment (API, DB, SPA), environment verification, smoke test.
- 16:00–18:00 — README, screenshots, architecture diagrams refresh.
- 18:00–20:00 — Test report, prompts export, submission checklist, final audit.
- 20:00–21:30 — Buffer: fix only what blocks the checklist.
- 21:30–22:00 — Submit (bundle or repo link) and verify the link/bundle.

---

## 3. Work breakdown (MoSCoW)

### Must (never cut)

- [ ] Auth: register, login, me, logout, JWT cookie + Bearer, RBAC.
- [ ] Admin seed; public registration cannot create admin.
- [ ] Event model + migrations + constraints.
- [ ] Event CRUD with unique code and validation.
- [ ] Upcoming list + search by name/venue/category/date/price.
- [ ] Booking with ticket validation, price snapshot, seat decrement.
- [ ] Cancellation with ownership, pre-start, seat return, no double cancel.
- [ ] Add seats.
- [ ] My bookings.
- [ ] React SPA with all attendee flows.
- [ ] Tests for every business rule, including concurrency.
- [ ] README + **My AI Usage** + screenshots.
- [ ] `prompts/` verbatim history.
- [ ] Test report.
- [ ] CI green.

### Should (drop only under time pressure)

- [ ] Admin UI (API remains even if UI is cut).
- [ ] Event detail page.
- [ ] Playwright E2E suite.
- [ ] Live deployment.
- [ ] Accessibility pass.
- [ ] Structured logging + health check.
- [ ] OpenAPI file.

### Could (only if ahead)

- [ ] Refresh-token rotation.
- [ ] Dark mode.
- [ ] Trigram search indexes.
- [ ] k6 smoke test.
- [ ] Sentry.
- [ ] Email notifications.

### Won't

- Payments, refunds, seat maps, waiting lists, social login, password reset,
  microservices, Kubernetes, multi-currency.

---

## 4. TDD workflow

For each behaviour:

```text
1. Write the smallest failing test that expresses the behaviour.
2. Run it. Confirm it fails for the right reason (red).
3. Commit the failing test (optional but ideal for the narrative).
4. Write the minimum production code to pass (green).
5. Commit the implementation.
6. Refactor with tests green; commit if non-trivial.
7. Update the test report and, if needed, the docs.
```

**Test-first exceptions:** dependency wiring, config, Docker, CI, and styling.
These still get a test where practical (e.g., a health-endpoint test).

**Commit message template:**

```text
<type>(<scope>): <imperative summary>

<why / what changed, 1–3 sentences>

Co-authored-by: OpenCode <opencode@users.noreply.github.com>
```

Types: `feat`, `fix`, `test`, `refactor`, `chore`, `docs`, `ci`, `style`, `perf`.

---

## 5. Commit narrative (red → green → refactor)

The history should read like a story. Aim for 50–70 commits. A representative
sequence:

### Foundation

1. `chore: initialise repository with node 24 pin and editor config`
2. `chore: add docker compose postgres with test database`
3. `chore: add environment contract and typed config`
4. `test: define health endpoint contract`
5. `feat: add express app factory and health endpoint`
6. `ci: add lint typecheck test and build pipeline`
7. `refactor: extract app factory from server entry point`

### Auth (M1)

8. `test: reject invalid registration payload`
9. `feat: add registration request schema`
10. `test: register a new attendee`
11. `feat: implement password hashing and user repository`
12. `feat: implement registration service`
13. `test: restore seats`-style edge test for duplicate email
14. `feat: map unique email violation to EMAIL_TAKEN`
15. `test: login returns a jwt and sets an httpOnly cookie`
16. `feat: implement login and token issuance`
17. `test: reject login with wrong password without user enumeration`
18. `feat: add generic invalid-credentials error`
19. `test: protect GET /api/auth/me`
20. `feat: add auth middleware for cookie and bearer`
21. `test: forbid attendees from admin routes`
22. `feat: add role guard middleware`
23. `test: seed an admin idempotently`
24. `feat: add admin seed script`
25. `refactor: introduce password-hasher port`

### Events (M2)

26. `test: list only upcoming non-deleted events`
27. `feat: add event repository and upcoming query`
28. `test: search by name venue category date and price`
29. `feat: implement event search query builder`
30. `test: create an event as admin`
31. `feat: implement event creation`
32. `test: reject duplicate event codes case-insensitively`
33. `feat: map unique code conflict to EVENT_CODE_TAKEN`
34. `test: allow an event to keep its own code on update`
35. `feat: implement event update with self-excluding uniqueness`
36. `test: soft-delete hides an event from catalogue`
37. `feat: implement soft delete`
38. `refactor: add event response mapper`

### Bookings (M3)

39. `test: reject zero negative fractional and non-numeric tickets`
40. `feat: add ticket count validation`
41. `test: book tickets and decrement availability`
42. `feat: implement booking transaction with price snapshot`
43. `test: reject booking above availability with no seat change`
44. `feat: add availability guard inside the transaction`
45. `test: reject booking for a started event`
46. `feat: add start-time guard`
47. `test: return only the current user's bookings`
48. `feat: implement my-bookings query`
49. `test: cancel own booking before start and return seats`
50. `feat: implement cancellation transaction`
51. `test: forbid cancelling another user's booking`
52. `test: reject double cancellation`
53. `test: concurrent bookings never oversell`
54. `refactor: extract booking transaction helper`
55. `test: admin adds seats and attendees cannot`
56. `feat: implement add-seats with rbac`

### Frontend (M4–M5)

57. `test: validate registration and login forms`
58. `feat: add auth pages and session provider`
59. `test: event card disables booking when sold out or started`
60. `feat: implement event card and dashboard`
61. `test: filters update the search query`
62. `feat: implement search and filter bar`
63. `test: booking dialog enforces quantity and total`
64. `feat: implement booking dialog and mutation`
65. `test: my bookings shows cancel only when eligible`
66. `feat: implement my bookings page`
67. `test: admin route redirects attendees`
68. `feat: add role-guarded admin layout`
69. `test: admin event form validation`
70. `feat: implement admin event management`
71. `style: responsive and accessible polish`
72. `a11y: add labels focus rings and live regions`

### Quality and ship (M6–M7)

73. `test(e2e): register search book and cancel`
74. `test(e2e): admin creates edits and deletes an event`
75. `ci: add playwright job and coverage artifacts`
76. `chore: add production dockerfile`
77. `docs: complete readme setup architecture and ai usage`
78. `docs: add screenshots and test report`
79. `chore: export ai sessions to prompts`
80. `chore: final submission checklist`

> Commit #13 above is intentionally a reminder: every commit must be meaningful.
> Do not pad history with empty or duplicate commits.

---

## 6. Cut lines

| Checkpoint   | If behind, drop in this order                                                |
| ------------ | ---------------------------------------------------------------------------- |
| Day 2, 18:00 | Dark mode → event detail page → fancy animations                             |
| Day 3, 10:00 | Admin edit UI (keep create/delete + API) → E2E admin spec                    |
| Day 3, 13:00 | Playwright suite (keep backend/frontend tests + manual smoke) → OpenAPI YAML |
| Day 3, 16:00 | Live deployment (keep local Docker + CI) — **but only as a last resort**     |

**Never cut:** auth, booking rules, concurrency test, tests for business rules,
README AI section, `prompts/`, test report, CI green, submission checklist.

---

## 7. Parallelisation with AI (and its limits)

Use AI sub-agents/threads for independent, low-coupling work:

- Generating test tables from the requirements matrix.
- Drafting UI components against a fixed API contract.
- Writing documentation from completed code.
- Reviewing diffs for security and accessibility.

Do **not** parallelise:

- Schema changes and the code that depends on them.
- The booking transaction and its tests.
- Auth middleware and route protection.
- Anything that touches the same files.

Every AI output is reviewed and validated by running tests. "The model said so"
is not evidence.

---

## 8. Daily routine

| Time         | Activity                                               |
| ------------ | ------------------------------------------------------ |
| Start        | Review the day's Must list; pick one vertical slice    |
| Every 25 min | Focus block; run the failing test first                |
| Every 60 min | Commit; push; check CI                                 |
| Midday       | Update test report; note blockers                      |
| End          | Export AI sessions, push, write a 3-line journal entry |
| Before sleep | Confirm tomorrow's first test is written and failing   |

---

## 9. Demo script (5 minutes)

1. **Open the deployed URL.** Show the responsive event dashboard (10 s).
2. **Register** a new attendee; show validation and redirect (30 s).
3. **Search/filter** for a category and price range; clear filters (30 s).
4. **Book 2 tickets**; show the live total and success toast (45 s).
5. **Try to overbook**; show the clear server error (30 s).
6. **Open My Bookings**; cancel the booking; show seats returning (45 s).
7. **Log in as admin**; create an event with a duplicate code (show 409), then a
   valid code; edit it; add seats; delete it (90 s).
8. **Show the repo**: commit history with red/green/refactor, CI run, coverage,
   `prompts/`, ADRs (60 s).
9. **Close** with the trade-offs and what you would do next (30 s).

---

## 10. Submission checklist (final 30 minutes)

- [ ] `git status` clean; all work committed.
- [ ] CI green on `main`.
- [ ] Tests pass from a clean clone.
- [ ] `.env` not committed; `.env.example` present.
- [ ] README setup steps verified in a fresh shell.
- [ ] Screenshots exist and render.
- [ ] **My AI Usage** section complete.
- [ ] `prompts/` contains every session, verbatim.
- [ ] Every AI-assisted commit has a co-author trailer.
- [ ] Test report populated with real numbers and CI link.
- [ ] Live URL healthy (if deployed).
- [ ] Repo public **or** bundle created and verified:
      `git bundle create <name>.bundle --all && git bundle verify <name>.bundle`
- [ ] Submission link tested in an incognito window.
