# 00 — Project Audit

**Audit date:** 2026-12-10
**Auditor:** AI planning session (OpenCode + DeepSeek V4.1 Flash), for human review
**Scope:** Workspace contents and the three assessment PDFs.

---

> **Status update (2026-12-11):** The original audit described an empty workspace.
> The repo now contains the implemented full-stack app, tests (unit/integration/RTL/E2E),
> CI workflow, and docs. See `README.md` and `docs/test-report.md` for current status.

## 1. Method

1. Inventoried every file in the workspace.
2. Extracted and read all three PDFs in full:
   - `Event Ticket Booking System Incubyte Assessment.pdf`
   - `Incubyte pre-placement talk FAQ.pdf`
   - `Software Craftsperson Apprentice Job Description .pdf`
3. Deconstructed the brief into functional, process, and deliverable requirements.
4. Cross-checked the FAQ and job description for implicit evaluation signals.
5. Recorded ambiguities and made explicit, reversible assumptions.
6. Scored readiness and produced the plan in [`02-plan.md`](02-plan.md).

---

## 2. Current-state inventory

| Path                                                    | Type         | Purpose                                            | State               |
| ------------------------------------------------------- | ------------ | -------------------------------------------------- | ------------------- |
| `Event Ticket Booking System Incubyte Assessment.pdf`   | PDF          | The kata brief and deliverables                    | Read                |
| `Incubyte pre-placement talk FAQ.pdf`                   | PDF          | Evaluation signals, deadline, process              | Read                |
| `Software Craftsperson Apprentice Job Description .pdf` | PDF          | Role values and expectations                       | Read                |
| `README.md`                                             | Markdown     | Living project README (created by this audit)      | Created             |
| `BLUEPRINT.md`                                          | Markdown     | Master plan (created by this audit)                | Created             |
| `docs/`                                                 | Markdown     | Audit, requirements, architecture, ADRs, strategy  | Created             |
| `backend/`                                              | —            | API source, tests, Prisma schema                   | **Missing**         |
| `frontend/`                                             | —            | React SPA source, tests                            | **Missing**         |
| `prompts/`                                              | —            | Verbatim AI session exports (required deliverable) | **Missing**         |
| `.github/workflows/ci.yml`                              | YAML         | CI/CD pipeline                                     | **Missing**         |
| `docker-compose.yml`                                    | YAML         | Local PostgreSQL                                   | **Missing**         |
| `.env.example`                                          | Env template | Configuration contract                             | **Missing**         |
| Git repository                                          | —            | Version history, TDD narrative                     | **Not initialised** |

**Bottom line:** this is a greenfield assessment. There is no code to audit for
quality or security; the audit therefore focuses on requirement coverage,
constraints, risks, and readiness.

---

## 3. What the brief actually asks for

### 3.1 Functional requirements

| #    | Requirement                          | Notes                                                                           |
| ---- | ------------------------------------ | ------------------------------------------------------------------------------- |
| F-01 | REST API in Node/TS, Python, or Ruby | Stack is free; we choose Node 24 + TypeScript + Express 5                       |
| F-02 | Persistent database                  | In-memory is explicitly insufficient; choose PostgreSQL 18                      |
| F-03 | Register and log in                  | Email + password; JWT token-based auth                                          |
| F-04 | Protected endpoints                  | Auth required; admin-only mutations                                             |
| F-05 | Event model                          | Unique ID, event code, name, venue, category, date/time, price, seats available |
| F-06 | Event CRUD                           | Create/update/delete admin-only; list and search readable                       |
| F-07 | Search                               | By name, venue, category, date range, price range                               |
| F-08 | Booking                              | `POST /api/events/:id/book` with `{ tickets }`; seats decrease                  |
| F-09 | Add seats                            | `POST /api/events/:id/add-seats` with `{ seats }`; admin-only                   |
| F-10 | My bookings                          | `GET /api/bookings/me` for the logged-in user                                   |
| F-11 | Cancel booking                       | Owner-only, pre-start, seats returned, no double cancel                         |
| F-12 | Booking record                       | User, event, tickets, total price snapshot, booked-at, status                   |
| F-13 | SPA                                  | HTML5, CSS3, Tailwind, React                                                    |
| F-14 | Auth UI                              | Register and login forms                                                        |
| F-15 | Event dashboard                      | Upcoming events, search/filter                                                  |
| F-16 | Booking UI                           | Ticket quantity, disabled when sold out or started                              |
| F-17 | My bookings UI                       | List + cancel eligible bookings                                                 |
| F-18 | Admin UI                             | Create/update/delete events, add seats                                          |
| F-19 | Design                               | Visually appealing, responsive, good UX                                         |

### 3.2 Business rules

| #     | Rule                      | Precise interpretation used in this plan                                                          |
| ----- | ------------------------- | ------------------------------------------------------------------------------------------------- |
| BR-01 | Unique event code         | Case-insensitive; normalised to uppercase; create and update reject duplicates with a clear error |
| BR-02 | Whole tickets ≥ 1         | Reject `0`, negatives, fractions, strings, `NaN`; seats unchanged                                 |
| BR-03 | Tickets ≤ seats available | Reject overbooking; seats unchanged                                                               |
| BR-04 | No past events            | Booking is rejected when `startsAt <= now()`                                                      |
| BR-05 | Booking record            | Store user, event, tickets, unit price snapshot, total, booked-at, status                         |
| BR-06 | Price snapshot            | `total = price at booking time × tickets`; later price changes do not affect it                   |
| BR-07 | Owner-only cancellation   | Another user's booking → `403`/`404`, never cancelled                                             |
| BR-08 | Pre-start cancellation    | Cancellation after start → `409`                                                                  |
| BR-09 | Seat return               | Successful cancellation increments seats by the booking's tickets                                 |
| BR-10 | No double cancel          | Second cancellation → `409`, seats unchanged                                                      |
| BR-11 | Add seats                 | Positive whole number; admin-only                                                                 |
| BR-12 | Role safety               | Public registration always creates `USER`; admin is seeded out-of-band                            |

### 3.3 Process and deliverable requirements

| #    | Requirement                                                                | Risk if missed                                 |
| ---- | -------------------------------------------------------------------------- | ---------------------------------------------- |
| P-01 | TDD: tests before implementation; red-green-refactor visible in history    | High — explicit evaluation criterion           |
| P-02 | Clean code, SOLID, readable naming, meaningful comments                    | High                                           |
| P-03 | Git with frequent, descriptive commits narrating the journey               | High                                           |
| P-04 | AI co-author trailer on every AI-assisted commit                           | High — explicit policy                         |
| P-05 | README with project explanation, local setup, screenshots, **My AI Usage** | Mandatory                                      |
| P-06 | Test report with suite results                                             | Mandatory                                      |
| P-07 | `prompts/` with every AI session, verbatim, unedited                       | Mandatory — edited history can cause rejection |
| P-08 | Public repo link or verified `git bundle`                                  | Mandatory                                      |
| P-09 | Fresh repository; first commit after receiving the assessment              | Mandatory                                      |
| P-10 | No copied code or reused assessment repo                                   | Mandatory — plagiarism rejection               |
| P-11 | Live deployment (optional, brownie points)                                 | Opportunity                                    |
| P-12 | CI/CD pipeline (FAQ: helps a submission stand out)                         | Opportunity                                    |

### 3.4 Evaluation signals from the FAQ and job description

The FAQ says reviewers look closely at **HOW** the work is done, not just the
feature checklist. The strongest signals are:

- A clear folder structure and well-organised code.
- Clean code and SOLID principles.
- TDD discipline and meaningful test coverage.
- A live deployment and CI/CD pipeline.
- Product thinking, pragmatic trade-offs, and the ability to explain _why_.
- Responsible, transparent AI usage inside a disciplined workflow.
- No copy-paste dumping; reviewers can spot it.

The job description adds: tests first, frequent small releases, pairing/review
mindset, full-stack ownership including infrastructure, and curiosity about
relational databases, CI tools, and performance.

**Implication:** the plan optimises for explainability and evidence, not feature
count. Every design choice gets an ADR; every business rule gets a test; every
commit tells a story.

---

## 4. Constraints

| Constraint    | Detail                                                   | Impact                                                          |
| ------------- | -------------------------------------------------------- | --------------------------------------------------------------- |
| Deadline      | 13 Dec 2026, 22:00 (assumed IST)                         | ~72 hours, ~30–36 focused hours                                 |
| Team          | Solo candidate                                           | No parallel human capacity; AI assists but does not own quality |
| Stack freedom | Node/TS, Python, Ruby                                    | Choose the stack with the best React + TDD + deployment fit     |
| Database      | Must be persistent                                       | PostgreSQL via Docker locally and Neon in production            |
| Frontend      | Must use React + Tailwind                                | No Next.js server components; Vite SPA                          |
| Auth          | Token-based                                              | JWT; httpOnly cookie for browser, Bearer for API clients        |
| AI policy     | Disclose tools, co-author commits, preserve full history | Process overhead must be planned, not retrofitted               |
| Fresh repo    | No reuse of prior katas                                  | Start from this folder; first commit after receipt              |
| Plagiarism    | No copied code                                           | All code authored/reviewed in this project; AI output reviewed  |
| Time zone     | Brief does not state one                                 | Store UTC; display local; document assumption                   |

---

## 5. Ambiguities and assumptions

These are recorded so the reviewer can see deliberate decisions rather than
accidents. Each is reversible.

| ID   | Ambiguity                     | Assumption / decision                                                                 | Rationale                                                                                                                                                                   |
| ---- | ----------------------------- | ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A-01 | Deadline time zone            | 13 Dec 2026, 22:00 **IST**                                                            | Incubyte is India-based; FAQ says "10 PM"                                                                                                                                   |
| A-02 | Backend stack                 | Node 24 + TypeScript + Express 5                                                      | One language end-to-end; strongest fit with React and the assessment                                                                                                        |
| A-03 | Are event reads protected?    | `GET /api/events`, `/search`, `/:id` are **public**; writes are admin-only            | A public upcoming-events dashboard is the natural reading; the brief marks only mutations "Admin only". One middleware line can require auth if strict reading is preferred |
| A-04 | Currency and precision        | INR, integer whole rupees                                                             | Avoids floating-point money bugs; ticket prices in the demo are whole rupees                                                                                                |
| A-05 | Category type                 | Free-text string (2–50 chars), with UI suggestions                                    | An enum would reject valid categories such as "comedy" or "festival"                                                                                                        |
| A-06 | Event code format             | Trimmed, uppercased, 1–50 chars, letters/digits/`-`/`_`                               | Unique and user-friendly without over-restricting test data                                                                                                                 |
| A-07 | Creating past events          | Allowed (admin); booking is blocked                                                   | The brief forbids _booking_ past events; allowing creation preserves testability and historical records                                                                     |
| A-08 | Deleting events with bookings | Soft delete (`deletedAt`)                                                             | Preserves booking history and referential integrity; hidden from catalogue and search                                                                                       |
| A-09 | Admin provisioning            | Seed script from `ADMIN_EMAIL`/`ADMIN_PASSWORD`; no admin signup                      | Prevents privilege escalation via public registration                                                                                                                       |
| A-10 | Token transport               | JWT in httpOnly cookie **and** accepted as `Authorization: Bearer`                    | Browser gets XSS-resistant storage; API tests/clients stay simple                                                                                                           |
| A-11 | List response shape           | Top-level JSON arrays; pagination metadata in headers                                 | Matches the simplest reading of "list of events"; avoids an envelope guess                                                                                                  |
| A-12 | Pagination defaults           | `page=1`, `limit=20`, max `100`                                                       | Predictable and safe                                                                                                                                                        |
| A-13 | Update semantics              | `PUT` accepts a partial body and updates supplied fields                              | Pragmatic and forgiving for UI/tests; documented as a deliberate deviation from strict PUT                                                                                  |
| A-14 | Search semantics              | All supplied filters combine with `AND`; text filters are case-insensitive substrings | Intuitive search; `q` spans name + venue + category                                                                                                                         |
| A-15 | Price range units             | `minPrice`/`maxPrice` inclusive, in whole INR                                         | Consistent with A-04                                                                                                                                                        |
| A-16 | Event date input              | ISO-8601 with offset; stored as `timestamptz` UTC                                     | Avoids server-local timezone bugs                                                                                                                                           |
| A-17 | Booking quantity limit        | No per-user cap beyond availability                                                   | Not required by the brief; could be a stretch rule                                                                                                                          |
| A-18 | Cancellation refunds          | No payment model; cancellation only returns seats                                     | Payments are out of scope                                                                                                                                                   |
| A-19 | Response for duplicate code   | `409 Conflict` with `EVENT_CODE_TAKEN`                                                | Clear, semantically correct                                                                                                                                                 |
| A-20 | Search endpoint name          | Literal `/api/events/search` (declared before `/:id` route)                           | Matches the brief exactly and avoids route shadowing                                                                                                                        |

---

## 6. Readiness scorecard

| Area                          | Weight | Current | Target | Gap                               |
| ----------------------------- | -----: | ------: | -----: | --------------------------------- |
| Requirements clarity          |    15% |     85% |   100% | Resolve open questions A-01/A-03  |
| Architecture                  |    15% |     80% |   100% | Implementation proof              |
| Data model                    |    10% |     85% |   100% | Migration + constraints           |
| Backend implementation        |    20% |      0% |   100% | Build                             |
| Frontend implementation       |    15% |      0% |   100% | Build                             |
| Automated tests               |    15% |      0% |   100% | Write first                       |
| CI/CD + deployment            |     5% |      0% |   100% | Pipeline + live URL               |
| Documentation + AI compliance |     5% |     70% |   100% | Screenshots, test report, prompts |

**Overall readiness: planning complete, execution not started.**

> The scorecard captures the state _before_ the blueprint documents in this
> folder were generated. Documentation readiness is now high; the remaining
> documentation gaps are the final screenshots, populated test report, and the
> exported `prompts/` history, which can only be completed after implementation.

---

## 7. Top risks (full register in `09-risk-register.md`)

1. **Time.** 72 hours is tight for full-stack + TDD + docs + deployment.
   Mitigation: vertical slices, hard cut lines, admin UI kept deliberately simple.
2. **AI-history compliance.** `prompts/` must be verbatim; retrofitting is risky.
   Mitigation: export sessions daily; never edit them.
3. **Prisma 7 setup friction.** ESM-first, generated client output, driver adapter,
   `prisma.config.ts`. Mitigation: pin 7.10.1, follow the v7 setup exactly, verify
   on day 1, fallback is Drizzle or raw SQL.
4. **Cookie/CORS deployment.** Cross-site cookies fail. Mitigation: same-origin
   `/api` rewrite on Vercel; Bearer support for tests.
5. **Concurrency bugs.** Naive read-then-write oversells. Mitigation: atomic conditional
   update in a transaction and a parallel-request integration test.
6. **Scope creep.** Payments, emails, seat maps. Mitigation: explicit Won't-have list.

---

## 8. Recommended immediate actions

1. Confirm A-01 (deadline/time zone), A-02 (stack), and A-03 (public reads).
2. Initialise Git and pin Node 24 LTS.
3. Create `docker-compose.yml`, `.env.example`, and the backend/frontend skeletons.
4. Write the first failing test and commit it with the AI co-author trailer.
5. Start exporting AI sessions into `prompts/` today, not at the end.

---

## 9. Traceability snapshot

| Brief requirement        | Requirement doc    | Architecture             | Tests                            |
| ------------------------ | ------------------ | ------------------------ | -------------------------------- |
| Register/login/JWT       | US-01, US-02       | Auth flow                | Auth integration matrix          |
| Event CRUD + unique code | US-05–US-09, BR-01 | Event service            | Event CRUD + conflict tests      |
| Search filters           | US-04              | Search query builder     | Filter combination matrix        |
| Book tickets             | US-10, BR-02–BR-06 | Booking transaction      | Booking rule + concurrency tests |
| Add seats                | US-12, BR-11       | Admin service            | Admin authorization + validation |
| My bookings              | US-11              | Booking query            | Ownership isolation tests        |
| Cancel booking           | US-13, BR-07–BR-10 | Cancellation transaction | Cancel matrix                    |
| React SPA + Tailwind     | US-14–US-20        | Frontend architecture    | RTL + Playwright                 |
| TDD / clean code / Git   | Plan §6            | Layering + ADRs          | Commit narrative + coverage      |
| AI disclosure            | AI usage doc       | —                        | Prompts folder + trailers        |
