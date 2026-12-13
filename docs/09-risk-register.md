# 09 — Risk Register and Decision Log

**Scoring:** likelihood (1–5) × impact (1–5). High ≥ 15, medium 8–14, low ≤ 7.
Review daily and before submission.

---

## 1. Risk register

| ID   | Risk                                 |   L |   I |  Score | Mitigation                                                        | Early trigger                              | Contingency                                                                    |
| ---- | ------------------------------------ | --: | --: | -----: | ----------------------------------------------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------ |
| R-01 | 72-hour window is too short          |   4 |   5 | **20** | Vertical slices; hard cut lines; deploy early; 20% buffer         | Behind at Day 2 18:00                      | Drop admin edit UI, E2E admin, event detail                                    |
| R-02 | TDD history not visible              |   3 |   5 | **15** | Commit failing test before implementation; daily `git log` review | A `feat:` with no preceding `test:`        | Add the missing test commit before continuing; never fake history              |
| R-03 | AI session history missing or edited |   3 |   5 | **15** | Export sessions daily with `opencode session export`; never edit  | No `prompts/` entries by Day 1 end         | Export all sessions immediately; include share links only if export impossible |
| R-04 | Co-author trailer missing            |   3 |   5 | **15** | Commit template with `--trailer`; check before push               | `git log` shows AI commits without trailer | Amend the commit before submission (allowed; history is still honest)          |
| R-05 | Prisma 7 ESM/config friction         |   3 |   4 | **12** | Follow v7 guide; pin 7.10.1; verify on Day 0                      | Client import or migrate errors            | Fall back to Drizzle or raw `pg` repositories behind the same ports            |
| R-06 | TypeScript 7 / Prisma mismatch       |   2 |   4 |      8 | Pin TypeScript 5.9.3 as Prisma recommends                         | Type errors after install                  | Downgrade TS; do not chase latest                                              |
| R-07 | Tailwind 4 setup confusion           |   2 |   3 |      6 | Use `@tailwindcss/vite` + `@import "tailwindcss"`                 | No styles generated                        | Follow official Vite guide; remove old PostCSS config                          |
| R-08 | React Router 8 API changes           |   2 |   3 |      6 | Use `react-router` package, declarative mode                      | Import errors                              | Fall back to React Router 7 (`react-router-dom`)                               |
| R-09 | Cookie blocked in production         |   3 |   5 | **15** | Same-origin `/api` rewrite; Bearer fallback; real-browser test    | Login works locally but not deployed       | Switch to Bearer token in memory for the demo, or single-container deploy      |
| R-10 | Overselling under concurrency        |   2 |   5 | **10** | Row lock transaction + 20-request test                            | Test shows success count > seats           | Fix locking; never weaken the test                                             |
| R-11 | Timezone / past-event bugs           |   3 |   4 | **12** | Store UTC; inject `Clock`; test boundary cases                    | Booking a just-started event succeeds      | Fix comparison; add regression test                                            |
| R-12 | Test DB / CI flakiness               |   3 |   3 |      9 | Real Postgres, truncate per test, serial integration, fixed clock | Intermittent failures                      | Isolate the test; fix ordering/state; no blind retries                         |
| R-13 | Scope creep                          |   3 |   4 | **12** | Explicit Won't list; cut lines; timebox                           | Building payments/emails/seat maps         | Revert; park in "future work"                                                  |
| R-14 | Free-tier cold start / sleep         |   3 |   3 |      9 | Wake before demo; health check; disclose in README                | First request times out                    | Use a paid instance for the demo day, or run locally                           |
| R-15 | Security flaw (IDOR/XSS/JWT)         |   2 |   5 | **10** | AuthZ matrix, generic login errors, validation, security tests    | Reviewer finds a bypass                    | Fix immediately; add regression test; document                                 |
| R-16 | Copied-code / plagiarism suspicion   |   1 |   5 |      5 | Write from tests; cite references; no repo copying; keep prompts  | Code that cannot be explained              | Remove it; rewrite with tests; explain in interview                            |
| R-17 | Screenshots/test report missing      |   3 |   4 | **12** | Capture screenshots daily; populate report after each run         | No `docs/assets` images by Day 3 noon      | Capture during final smoke test; generate report from CI                       |
| R-18 | Submission link/bundle broken        |   1 |   5 |      5 | Verify in incognito; `git bundle verify`                          | Link requires login / bundle fails         | Make repo public or re-create the bundle                                       |
| R-19 | Render PostgreSQL limits/timeouts    |   3 |   3 |      9 | Internal URL at runtime; direct for migrations; connection limits | `too many connections`                     | Reduce pool size; enable provider pooling; retry                               |
| R-20 | Accessibility/responsive issues      |   3 |   3 |      9 | Labels, focus, keyboard, 375 px check, axe                        | Keyboard trap / no labels                  | Fix before submission; accessibility is an explicit quality signal             |
| R-21 | Admin UI incomplete                  |   3 |   3 |      9 | Build last; API is the source of truth                            | Day 3 10:00 with no admin UI               | Ship API + a minimal table/form; drop edit if necessary                        |
| R-22 | Demo credentials leak                |   1 |   5 |      5 | `.env` ignored; seed reads env; rotate before sharing             | `.env` committed                           | Rotate secrets; remove from history; disclose in README                        |

### Top five to watch

1. R-01 time.
2. R-02 TDD evidence.
3. R-03/R-04 AI compliance.
4. R-09 cookie/deployment.
5. R-10 concurrency correctness.

---

## 2. Assumptions log

| ID   | Assumption                                  | Impact if wrong                   | Revisit by |
| ---- | ------------------------------------------- | --------------------------------- | ---------- |
| A-01 | Deadline 13 Dec 2026, 22:00 IST             | Schedule shifts                   | Day 0      |
| A-02 | Node/TS/Express stack accepted              | Architecture rewrite              | Day 0      |
| A-03 | Event reads are public                      | Add auth middleware to GET routes | Day 1      |
| A-04 | INR whole rupees                            | Schema/API change                 | Day 1      |
| A-05 | Category is free text                       | Enum + validation change          | Day 1      |
| A-06 | Event code uppercase `[A-Z0-9_-]`           | Normaliser change                 | Day 1      |
| A-07 | Past events can be created but not booked   | Validation change                 | Day 1      |
| A-08 | Soft delete preserves bookings              | Schema/query change               | Day 1      |
| A-09 | Admin only via seed                         | Auth flow change                  | Day 1      |
| A-10 | Cookie + Bearer auth                        | Frontend/API client change        | Day 0      |
| A-11 | List responses are top-level arrays         | Contract/UI change                | Day 1      |
| A-12 | Pagination default 20/max 100               | UI change                         | Day 2      |
| A-13 | PUT accepts partial bodies                  | Test/UI change                    | Day 1      |
| A-14 | Search filters combine with AND             | Query change                      | Day 1      |
| A-15 | Inclusive price ranges                      | Query change                      | Day 1      |
| A-16 | UTC storage, offset-aware input             | Date handling change              | Day 1      |
| A-17 | No per-user ticket cap                      | Add rule if required              | Day 3      |
| A-18 | No payments/refunds                         | Cancellation semantics change     | Day 0      |
| A-19 | `409` for business conflicts                | Status-code tests change          | Day 1      |
| A-20 | `/api/events/search` declared before `/:id` | Route shadowing bug               | Day 1      |

---

## 3. Open questions (answer before coding)

1. **Deadline/time zone:** is 13 Dec 22:00 IST correct? (A-01)
2. **Stack:** confirm Node/TS is acceptable for the submission. (A-02)
3. **Event reads:** public, or protected as the brief's heading suggests? (A-03)
4. **Field names:** will the reviewer use `code`/`startsAt`/`price`/`seatsAvailable`
   or aliases? We accept both, but confirm if possible.
5. **Deployment accounts:** are Vercel/Render/PostgreSQL available, or should we use a
   single Docker host?
6. **AI tools:** which tools must be listed besides OpenCode? Export all sessions.
7. **Screenshots:** any required resolution or format? (PNG, 1440 px wide is safe.)
8. **Currency:** INR expected? The brief does not state one.

---

## 4. Decision log

| Date       | Decision                                                 | Rationale                                          | Record             |
| ---------- | -------------------------------------------------------- | -------------------------------------------------- | ------------------ |
| 2026-12-10 | Use Node 24 + TypeScript 5.9 + Express 5                 | End-to-end types, fast TDD, reviewer familiarity   | ADR-0001           |
| 2026-12-10 | Use PostgreSQL 18 + Prisma 7.10.1                        | Real constraints/transactions, strong schema story | ADR-0004           |
| 2026-12-10 | JWT in httpOnly cookie + Bearer support                  | XSS-resistant browser session, testable API        | ADR-0003           |
| 2026-12-10 | Row-lock booking transaction                             | Correct, clear errors, no oversell                 | ADR-0005           |
| 2026-12-10 | React 19 + Vite 8 + Tailwind 4 + Router 8 + Query 5      | SPA fit, speed, low ceremony                       | ADR-0006           |
| 2026-12-10 | Vitest + Supertest + RTL/MSW + Playwright, real Postgres | Credible tests, fast feedback                      | ADR-0007           |
| 2026-12-10 | Vercel + Render + Neon, same-origin rewrite              | Modern split deploy, first-party cookie            | ADR-0008           |
| 2026-12-10 | Soft-delete events                                       | Preserve booking history                           | ADR-0009           |
| 2026-12-10 | Top-level arrays for lists, headers for pagination       | Simplest contract reading                          | Audit A-11         |
| 2026-12-10 | Accept common field aliases                              | Brief does not prescribe JSON names                | API spec §1.4      |
| 2026-12-10 | No shared contracts package                              | Keep the 72-hour build lean                        | Audit A-02, README |
| 2026-12-10 | No refresh tokens in MVP                                 | Time; 60-min token is enough for demo              | ADR-0003           |

---

## 5. Contingency playbook

| Situation                                 | Action                                                                                                      |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Day 2 ends with backend incomplete        | Stop UI work; finish booking/cancel APIs; use a minimal UI                                                  |
| Booking concurrency test fails repeatedly | Add logging, inspect transaction boundaries, simplify to conditional `UPDATE ... WHERE seats >= n`          |
| Prisma blocks progress for > 2 hours      | Switch repositories to `pg` + SQL behind the same interfaces                                                |
| Deployment fails at 20:00 on Day 3        | Submit local + CI; record the deployment attempt and error in README; do not miss the deadline              |
| AI history export fails                   | Use public share links for each session, listed in `prompts/README.md`; paste full transcripts if necessary |
| Test suite is flaky                       | Run integration serially; fix state leakage; do not ship a flaky suite                                      |
| Admin UI behind schedule                  | Ship create + delete + add-seats; drop edit UI                                                              |
| Reviewer expects protected event reads    | Add `authenticate` to the three GET event routes; update tests in one commit                                |

---

## 6. Daily risk review (5 minutes)

- What is the highest-score risk right now?
- Did any trigger fire?
- Is the commit narrative still red→green→refactor?
- Are AI sessions exported and trailers present?
- Is CI green?
- What is the next smallest test?
