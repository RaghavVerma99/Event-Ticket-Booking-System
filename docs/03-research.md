# 03 — Research and Stack Decisions

**Research date:** 2026-12-10
**Method:** official package registries, official runtime/database release data,
and official framework documentation. Versions were read from registry
`dist-tags`/release endpoints on the research date; exact versions must be pinned
in lockfiles.

---

## 1. Research questions

1. Which permitted backend stack best fits a 72-hour, test-first, full-stack build?
2. Which database and ORM give the best balance of correctness, speed, and
   reviewer familiarity?
3. Which frontend tooling is current, stable, and compatible with React 19?
4. How should authentication tokens be transported without creating deployment
   or security problems?
5. How should booking concurrency be handled?
6. Which testing stack proves business rules credibly in CI?
7. What is the simplest deployment topology that still looks production-shaped?
8. Which version-specific gotchas could waste hours?

---

## 2. Verified version matrix

> Verified 2026-12-10 from npm, nodejs.org, and postgresql.org. Pin exact versions
> in `package-lock.json`; do not use floating `latest` in production.

### Runtime and data

| Component            | Version                   | Source                       | Note                                                                                                |
| -------------------- | ------------------------- | ---------------------------- | --------------------------------------------------------------------------------------------------- |
| Node.js              | **24.24.0 LTS (Krypton)** | nodejs.org/dist              | Active LTS; broad platform support. Node 26 is the newest LTS but 24 is the safer deployment target |
| npm                  | 11.21.3                   | nodejs.org/dist              | Ships with Node 24                                                                                  |
| PostgreSQL           | **18.7**                  | postgresql.org/versions.json | Current major, supported to Nov 2030                                                                |
| TypeScript           | **5.9.3**                 | npm                          | Prisma 7 officially recommends 5.9.x; do **not** jump to TS 7 yet                                   |
| Prisma CLI / Client  | **7.10.1**                | npm                          | Stable v7 line; v8 is still RC                                                                      |
| `@prisma/adapter-pg` | **7.10.1**                | npm                          | Required driver adapter in Prisma 7                                                                 |
| `pg`                 | 8.23.1                    | npm                          | Underlying PostgreSQL driver                                                                        |
| Express              | **5.3.0**                 | npm                          | Stable v5; async errors forwarded automatically                                                     |
| Zod                  | **4.6.7**                 | npm                          | Request/response validation                                                                         |
| `jose`               | **6.3.1**                 | npm                          | ESM-native JWT (HS256)                                                                              |
| `bcryptjs`           | **3.0.3**                 | npm                          | Pure-JS password hashing; no native build risk                                                      |
| `helmet`             | 9.0.0                     | npm                          | Security headers                                                                                    |
| `express-rate-limit` | 8.7.6                     | npm                          | Auth throttling                                                                                     |
| `pino` / `pino-http` | 10.4.0 / 11.0.0           | npm                          | Structured logs                                                                                     |
| `cookie-parser`      | 1.4.7                     | npm                          | Cookie parsing                                                                                      |
| `dotenv`             | 18.0.10                   | npm                          | Prisma 7 no longer loads env automatically                                                          |

### Frontend

| Component              | Version                    | Source     | Note                                                                |
| ---------------------- | -------------------------- | ---------- | ------------------------------------------------------------------- |
| React / React DOM      | **19.3.1**                 | npm        | Current stable                                                      |
| Vite                   | **8.4.2**                  | npm        | Current stable                                                      |
| `@vitejs/plugin-react` | 6.3.1                      | npm        | Vite 8-compatible                                                   |
| Tailwind CSS           | **4.3.5**                  | npm        | v4 uses `@tailwindcss/vite`, not PostCSS config                     |
| `@tailwindcss/vite`    | 4.3.5                      | npm        | Vite plugin                                                         |
| React Router           | **8.5.4** (`react-router`) | npm / docs | Use the `react-router` package; `react-router-dom` is legacy at 7.x |
| TanStack Query         | **5.108.7**                | npm        | Server-state cache, mutations, invalidation                         |
| React Hook Form        | 7.93.0                     | npm        | Form state                                                          |
| `@hookform/resolvers`  | 7.0.13                     | npm        | Zod resolver                                                        |
| `date-fns`             | 4.4.0                      | npm        | Date formatting/validation                                          |

### Testing and quality

| Component                     | Version    | Source | Note                                    |
| ----------------------------- | ---------- | ------ | --------------------------------------- |
| Vitest                        | **5.1.2**  | npm    | Unit + integration runner               |
| Supertest                     | 7.3.2      | npm    | HTTP assertions against the Express app |
| React Testing Library         | 16.3.3     | npm    | Component tests                         |
| `@testing-library/jest-dom`   | 8.0.0      | npm    | DOM matchers                            |
| `@testing-library/user-event` | 14.6.15    | npm    | Realistic interactions                  |
| MSW                           | **3.0.10** | npm    | Network mocking in component tests      |
| Playwright                    | **1.65.2** | npm    | E2E across Chromium/Firefox/WebKit      |
| jsdom                         | 31.1.0     | npm    | DOM environment                         |
| ESLint                        | 10.16.0    | npm    | Lint                                    |
| Prettier                      | 3.10.2     | npm    | Formatting                              |

### Infrastructure

| Component      | Version | Note                          |
| -------------- | ------- | ----------------------------- |
| Docker Compose | current | Local PostgreSQL 18 + test DB |
| GitHub Actions | current | CI/CD                         |
| Vercel         | current | Static SPA + `/api` rewrite   |
| Render         | current | Express API web service       |
| Neon           | current | Managed PostgreSQL 18         |

---

## 3. Backend stack comparison

Scoring: 1 (poor) – 5 (excellent), weighted for this assessment.

| Criterion                   | Weight | Node + TS + Express | Python + FastAPI | Ruby + Rails |
| --------------------------- | -----: | ------------------: | ---------------: | -----------: |
| Fit with React/TypeScript   |    20% |                   5 |                3 |            2 |
| TDD ergonomics              |    20% |                   4 |                5 |            4 |
| Speed to a correct REST API |    15% |                   5 |                5 |            3 |
| Type safety across API/UI   |    15% |                   5 |                3 |            2 |
| Deployment simplicity       |    10% |                   5 |                4 |            3 |
| Reviewer familiarity        |    10% |                   4 |                4 |            3 |
| AI-assisted velocity        |    10% |                   5 |                4 |            3 |
| **Weighted score**          |        |            **4.75** |         **4.05** |     **2.85** |

**Decision: Node.js 24 + TypeScript 5.9 + Express 5.**

Why Express over NestJS or Fastify:

- Express 5 is minimal, familiar, and has first-class async error propagation.
- NestJS adds DI/module ceremony that is hard to justify for ~15 endpoints in
  72 hours; its structure is excellent but slows the TDD loop.
- Fastify is fast and well-typed, but Express has broader reviewer familiarity and
  more examples for JWT/cookie middleware.
- The clean architecture is enforced by our own layering and tests, not by a
  framework.

Why Prisma 7 over Drizzle or raw SQL:

- Schema-first migrations, a readable data model, and strong reviewer familiarity.
- Type-safe client generation reduces mapping code.
- v7 is current and Rust-free, with a driver adapter; v8 is still RC and should be
  avoided for a time-boxed deliverable.
- **Trade-off:** v7 is ESM-first and has setup changes (see §7). This is planned
  for, not discovered at 2 a.m.

Why PostgreSQL over SQLite or MongoDB:

- The brief requires a real database; PostgreSQL is the strongest signal of
  production thinking (constraints, transactions, `timestamptz`, row locks).
- SQLite would struggle to demonstrate row-level concurrency convincingly.
- MongoDB would make relational booking invariants harder to enforce.
- PostgreSQL 18 is current and available on Neon/Render.

Why `bcryptjs` over Argon2:

- No native build step, so CI/Docker/Render cannot fail on a compiler.
- Cost 12 is acceptable for a demo; Argon2id is the preferred production upgrade
  and is noted in the ADR.
- bcrypt truncates at 72 bytes; the schema enforces a maximum password length.

---

## 4. Frontend stack comparison

| Criterion                               | Weight | React + Vite + Tailwind |  Next.js | Angular |
| --------------------------------------- | -----: | ----------------------: | -------: | ------: |
| Brief compliance (SPA, React, Tailwind) |    25% |                       5 |        4 |       2 |
| Speed to build SPA                      |    20% |                       5 |        3 |       2 |
| Deployment simplicity                   |    15% |                       5 |        4 |       3 |
| Reviewer familiarity                    |    15% |                       5 |        5 |       2 |
| Bundle/runtime simplicity               |    10% |                       5 |        3 |       3 |
| State/data ergonomics                   |    15% |                       5 |        4 |       3 |
| **Weighted score**                      |        |                 **5.0** | **3.95** | **2.4** |

**Decision:** React 19 + Vite 8 + Tailwind 4 + React Router 8 + TanStack Query 5.

- Vite is the fastest SPA feedback loop and has a clean static build for Vercel.
- Tailwind 4's Vite plugin removes PostCSS configuration.
- React Router 8 declarative mode is enough; no server rendering is required.
- TanStack Query handles caching, loading/error states, and mutation invalidation
  without a global Redux store. Local UI state stays in React.
- React Hook Form + Zod keeps forms fast and validation consistent with the API.

---

## 5. Authentication research

| Option                            | XSS resistance | CSRF exposure | Deployment friction            | Verdict                                                        |
| --------------------------------- | -------------- | ------------- | ------------------------------ | -------------------------------------------------------------- |
| JWT in `localStorage`             | Weak           | Low           | Low                            | Rejected — token readable by any XSS                           |
| JWT in memory only                | Strong         | Low           | Low                            | Rejected — refresh loses session; needs refresh flow           |
| JWT in httpOnly cookie            | Strong         | Medium        | Medium (cross-site cookies)    | **Chosen**, with SameSite + origin checks                      |
| Server sessions + cookie          | Strong         | Medium        | Medium (sticky sessions/Redis) | Rejected — brief asks for token-based auth                     |
| JWT cookie **and** Bearer support | Strong         | Medium        | Low                            | **Chosen** — browser uses cookie, tests/API clients use Bearer |

Key decisions:

- HS256 with a ≥ 48-byte secret from the environment.
- 60-minute access token; logout clears the cookie.
- Cookie: `httpOnly`, `SameSite=Lax`, `Secure` in production, `Path=/`.
- State-changing cookie-authenticated requests also pass an `Origin` check.
- Production uses a same-origin `/api` rewrite so the cookie is first-party.
- No refresh-token rotation in the MVP; it is a documented stretch goal.
- Stateless JWTs cannot be revoked before expiry; logout is client-side cookie
  clearing. A `tokenVersion` column is the documented upgrade path.

---

## 6. Booking concurrency research

Three approaches were considered:

| Approach                                                                   | Correctness                                 | Complexity  | Verdict                                  |
| -------------------------------------------------------------------------- | ------------------------------------------- | ----------- | ---------------------------------------- |
| Read seats → check → write                                                 | Fails under concurrency (lost update)       | Low         | Rejected                                 |
| Atomic conditional `UPDATE ... WHERE seatsAvailable >= n`                  | Correct                                     | Low–medium  | Good, but error diagnosis is coarse      |
| Atomic conditional `UPDATE ... WHERE seatsAvailable >= n` in a transaction | Correct, ORM-only, clear invariant          | Low–medium  | **Chosen**                               |
| `SELECT ... FOR UPDATE` row lock + checks + update in one transaction      | Correct, clear errors, serialises per event | Medium      | Viable alternative                       |
| Optimistic version column + retry                                          | Correct                                     | Medium–high | Rejected for MVP; unnecessary retry loop |

The chosen transaction:

1. `BEGIN`
2. Atomically decrement seats: `UPDATE events SET seatsAvailable = seatsAvailable - tickets WHERE id=? AND deletedAt IS NULL AND startsAt > now AND seatsAvailable >= tickets`
3. If no row changed, read the event and return a precise 404/409 reason.
4. `INSERT booking` with price snapshot.
5. `COMMIT`

Cancellation follows the same guarded-transaction pattern: verify ownership/status/start time, conditionally mark cancelled, increment seats, commit.

A concurrency test fires N parallel booking requests and asserts:

- successes × tickets + remaining seats = initial seats
- failures are `409` with no partial writes
- no booking exists without a matching seat decrement

---

## 7. Version-specific gotchas (read before coding)

### Prisma 7

- ESM-first: set `"type": "module"` and use `module: ESNext` /
  `moduleResolution: bundler`.
- Generator provider is `prisma-client` (not `prisma-client-js`), and `output` is
  required. Import from the generated path, not `@prisma/client`.
- A driver adapter is required. For PostgreSQL:
  `new PrismaClient({ adapter: new PrismaPg({ connectionString }) })`.
- `url` lives in `prisma.config.ts`, not the `datasource` block.
- `prisma migrate dev` no longer auto-runs `generate` or `seed`; run them
  explicitly.
- Environment variables are not auto-loaded by the CLI; import `dotenv/config` in
  `prisma.config.ts`.
- Node ≥ 20.19 is required; TypeScript 5.9.x is recommended.
- Use `DIRECT_DATABASE_URL` for migrations against pooled Neon connections.

### Tailwind 4

- Install `tailwindcss` + `@tailwindcss/vite`.
- Add `tailwindcss()` to Vite plugins.
- In CSS: `@import "tailwindcss";` — no `tailwind.config.js` is required for the
  default setup.
- Theme customization uses `@theme` variables in CSS.

### Express 5

- Async route handlers that reject are forwarded to the error middleware; no
  `express-async-errors` wrapper needed.
- Path-to-regexp syntax changed; avoid legacy `*` patterns and use named params.
- `req.query` is a getter; use a validation layer rather than mutating it.

### React Router 8

- Install `react-router`, not `react-router-dom`.
- Declarative mode: wrap the app in `<BrowserRouter>`.
- Use `useNavigate`, `NavLink`, `Outlet`, and layout routes for guards.

### Vite 8 / Node 24

- Vite 8 requires a modern Node version; Node 24 LTS satisfies it.
- Use `server.proxy` for `/api` in development. Production uses the platform
  rewrite, not Vite.

### Testing

- Vitest 5 is ESM-native; configure `environment: "jsdom"` for frontend tests and
  `node` for backend tests.
- Supertest 7 imports the Express app instance; never call `listen` in tests.
- Real PostgreSQL integration tests need a separate database and serial execution
  for truncation-based isolation.
- Playwright's `webServer` can start both apps; use API requests for deterministic
  seeding.

---

## 8. Deployment research

| Topology                                                | Pros                                                    | Cons                                             | Verdict         |
| ------------------------------------------------------- | ------------------------------------------------------- | ------------------------------------------------ | --------------- |
| Single Docker container: Express serves API + built SPA | One origin, one deploy, cookies trivial                 | Less "modern split"; static caching needs config | Strong fallback |
| Vercel SPA + Render API + Neon DB                       | Modern, free tiers, CI/CD friendly, same-origin rewrite | Two services; rewrite/cookie must be verified    | **Chosen**      |
| Netlify SPA + Railway API + Railway DB                  | Simple                                                  | Fewer free-tier guarantees; cookie/CORS setup    | Alternative     |
| Fly.io all-in-one                                       | Great control                                           | More ops knowledge required in 72 h              | Rejected        |
| AWS (ECS/RDS/S3)                                        | Production-realistic                                    | Too much setup for the window                    | Rejected        |

Production checks:

- `/api/health` returns 200 and includes a DB ping.
- The SPA rewrite forwards `/api/*` and preserves cookies.
- `Secure` cookies work because both hops are HTTPS.
- `prisma migrate deploy` runs on release, using the direct database URL.
- CORS is only needed for local dev and direct API clients; the browser uses the
  same origin.
- Free-tier cold starts are disclosed in the README.

---

## 9. Rejected alternatives (summary)

| Alternative                 | Why rejected                                                              |
| --------------------------- | ------------------------------------------------------------------------- |
| NestJS                      | Ceremony slows the TDD loop for this scope                                |
| Fastify                     | Less familiar to reviewers; Express is sufficient                         |
| Python/FastAPI              | Strong TDD story, but loses end-to-end TypeScript                         |
| Rails                       | Fast CRUD, but weaker fit with React and TypeScript                       |
| SQLite                      | Weak concurrency story; less production-like                              |
| MongoDB                     | Relational invariants are central to this domain                          |
| Drizzle                     | Excellent, but Prisma's schema/migrations are more reviewer-friendly here |
| Prisma 8 RC                 | Not stable; unacceptable risk in a 72-hour window                         |
| TypeScript 7                | Prisma 7 recommends 5.9.x; avoid toolchain surprises                      |
| Redux Toolkit               | TanStack Query + local state is enough                                    |
| Next.js                     | SSR is unnecessary for an authenticated SPA; adds deployment complexity   |
| localStorage JWT            | XSS exposure; contradicts a security-conscious narrative                  |
| Jest                        | Vitest is faster, ESM-native, and shares Vite config                      |
| Mocked DB integration tests | Would not prove constraints, transactions, or concurrency                 |

---

## 10. References

- Node.js releases: <https://nodejs.org/dist/index.json>
- PostgreSQL versions: <https://www.postgresql.org/versions.json>
- npm registry (versions): <https://registry.npmjs.org/>
- Express 5 migration: <https://expressjs.com/en/guide/migrating-5.html>
- Prisma 7 upgrade guide: <https://www.prisma.io/docs/orm/more/upgrade-guides/upgrading-versions/upgrading-to-prisma-7>
- Prisma config reference: <https://www.prisma.io/docs/orm/reference/prisma-config-reference>
- Tailwind CSS with Vite: <https://tailwindcss.com/docs/installation/using-vite>
- React Router installation: <https://reactrouter.com/start/declarative/installation>
- TanStack Query: <https://tanstack.com/query/latest>
- Vitest: <https://vitest.dev/guide/>
- Playwright: <https://playwright.dev/docs/intro>
- OWASP Password Storage Cheat Sheet: <https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html>
- OWASP JWT Cheat Sheet: <https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_for_Java_Cheat_Sheet.html>
- OWASP CSRF Prevention Cheat Sheet: <https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html>
- PostgreSQL row locking: <https://www.postgresql.org/docs/current/explicit-locking.html>
- GitHub Actions: <https://docs.github.com/en/actions>
- Vercel rewrites: <https://vercel.com/docs/rewrites>
- Neon connection pooling: <https://neon.com/docs/connect/connection-pooling>
