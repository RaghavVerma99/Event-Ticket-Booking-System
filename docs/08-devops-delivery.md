# 08 — DevOps and Delivery

**Goal:** one-command local setup, a green CI pipeline on every push, and a
repeatable production deployment with migrations and health checks.

---

## 1. Environments

| Environment | Purpose             | Database                                       | URL                                                                    |
| ----------- | ------------------- | ---------------------------------------------- | ---------------------------------------------------------------------- |
| Local       | Development         | Docker PostgreSQL 18                           | `http://localhost:5173` / `:3000`                                      |
| Test        | Automated tests     | Docker/CI PostgreSQL 18 (`event_booking_test`) | ephemeral                                                              |
| Preview     | Optional PR preview | Render PostgreSQL branch/copy (optional)       | Vercel preview                                                         |
| Production  | Demo/live           | Render PostgreSQL 18                           | <https://event-ticket-booking-system-nu.vercel.app/> (Vercel + Render) |

Configuration is 12-factor: everything comes from environment variables. No
environment-specific code paths except `NODE_ENV` behaviour (logs, cookies,
rate limits).

---

## 2. Local infrastructure

### `docker-compose.yml`

```yaml
services:
  db:
    image: postgres:18-alpine
    container_name: event-booking-db
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgres
      POSTGRES_DB: event_booking
    ports:
      - "5432:5432"
    volumes:
      - db_data:/var/lib/postgresql/data
      - ./docker/init:/docker-entrypoint-initdb.d:ro
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres -d event_booking"]
      interval: 5s
      timeout: 5s
      retries: 10

volumes:
  db_data:
```

### `docker/init/01-create-test-db.sql`

```sql
CREATE DATABASE event_booking_test OWNER postgres;
```

Init scripts run only on a fresh volume. To recreate:

```bash
docker compose down -v
docker compose up -d db
```

### Local commands

```bash
docker compose up -d db
cd backend && npm install && npm run db:migrate && npm run db:generate && npm run db:seed && npm run dev
cd frontend && npm install && npm run dev
```

---

## 3. Container build (optional, recommended)

`backend/Dockerfile`

```dockerfile
# syntax=docker/dockerfile:1

FROM node:24-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci

FROM node:24-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npx prisma generate && npm run build

FROM node:24-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
RUN addgroup -S app && adduser -S app -G app
COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/prisma.config.ts ./prisma.config.ts
COPY --from=build /app/package*.json ./
USER app
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1
CMD ["node", "dist/server.js"]
```

Notes:

- Prisma 7 generates the client into `src/generated/prisma`; `tsc` compiles it to
  `dist/generated/prisma`. Verify no non-TS assets are required; if there are,
  copy them explicitly.
- Migrations are a **release step**, not a container start step. Run
  `npx prisma migrate deploy` with the direct database URL before switching
  traffic. If the platform lacks a release phase, run it in the build command.
- Keep the runtime image non-root.

`frontend/Dockerfile` (only for the single-container fallback; Vercel is primary):

```dockerfile
FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
```

---

## 4. CI pipeline (GitHub Actions)

`.github/workflows/ci.yml`

```yaml
name: CI

on:
  push:
    branches: [main]
  pull_request:

concurrency:
  group: ci-${{ github.ref }}
  cancel-in-progress: true

jobs:
  backend:
    name: Backend
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:18-alpine
        env:
          POSTGRES_USER: postgres
          POSTGRES_PASSWORD: postgres
          POSTGRES_DB: event_booking_test
        ports:
          - 5432:5432
        options: >-
          --health-cmd "pg_isready -U postgres"
          --health-interval 5s
          --health-timeout 5s
          --health-retries 10
    env:
      NODE_ENV: test
      DATABASE_URL: postgresql://postgres:postgres@localhost:5432/event_booking_test
      DIRECT_DATABASE_URL: postgresql://postgres:postgres@localhost:5432/event_booking_test
      TEST_DATABASE_URL: postgresql://postgres:postgres@localhost:5432/event_booking_test
      JWT_SECRET: ci-only-secret-at-least-48-characters-long-000000
      BCRYPT_ROUNDS: 4
    defaults:
      run:
        working-directory: backend
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 24
          cache: npm
          cache-dependency-path: backend/package-lock.json
      - run: npm ci
      - run: npm run db:generate
      - run: npx prisma migrate deploy
      - run: npm run format:check
      - run: npm run lint
      - run: npm run typecheck
      - run: npm run test:unit
      - run: npm run test:integration
      - run: npm run test:coverage
      - run: npm run build
      - uses: actions/upload-artifact@v4
        if: always()
        with:
          name: api-coverage
          path: backend/coverage

  frontend:
    name: Frontend
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: frontend
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 24
          cache: npm
          cache-dependency-path: frontend/package-lock.json
      - run: npm ci
      - run: npm run format:check
      - run: npm run lint
      - run: npm run typecheck
      - run: npm run test
      - run: npm run test:coverage
      - run: npm run build
      - uses: actions/upload-artifact@v4
        if: always()
        with:
          name: web-coverage
          path: frontend/coverage
```

> Pin action majors and review them periodically. The YAML above is a working
> template, not a claim about the latest action release.

### Pipeline guarantees

- Integration tests run against a **real** PostgreSQL 18 service.
- The Prisma client is generated before typecheck/build.
- Migrations are applied before tests, so migration drift fails CI.
- Coverage artifacts are retained for the test report.
- Concurrency cancels superseded runs to save minutes.

CI also includes an E2E (Playwright) job that runs the Chromium project against a
real PostgreSQL service. Local runs can also execute Firefox/mobile projects when
host dependencies are available.

---

## 5. CD and deployment

### Recommended topology

```mermaid
flowchart LR
  DEV[git push main] --> CI[GitHub Actions]
  CI -->|green| V[Vercel builds SPA]
  CI -->|green| R[Render builds API]
  R -->|migrate deploy| N[(Render PostgreSQL)]
  V -->|/api rewrite| R
```

| Component | Platform               | Trigger                             |
| --------- | ---------------------- | ----------------------------------- |
| SPA       | Vercel                 | Git integration on `main`           |
| API       | Render web service     | Deploy hook after CI                |
| Database  | Render PostgreSQL      | Managed; migrations from CI/release |
| Secrets   | Vercel/Render env vars | Manual, never in Git                |

### `vercel.json` (SPA rewrite)

The repo includes `frontend/vercel.json` (for Vercel Root Directory = `frontend`).
It is configured for Render service `https://event-ticket-booking-system-0jcg.onrender.com`.
Redeploy Vercel after changing this file.

```json
{
  "rewrites": [
    {
      "source": "/api/:path*",
      "destination": "https://event-ticket-booking-system-0jcg.onrender.com/api/:path*"
    },
    {
      "source": "/(.*)",
      "destination": "/index.html"
    }
  ]
}
```

This makes the browser see one origin, so the JWT cookie is first-party. Verify
`Set-Cookie` passes through the rewrite in a real browser before submission.

### Live audit (2026-12-13)

- Vercel SPA: `https://event-ticket-booking-system-nu.vercel.app/` returns 200.
- Vercel `/api/health` now returns 503 proxied from Render, which confirms the
  deployed `vercel.json` rewrite is active (it previously returned a Vercel 404).
- Render API: `https://event-ticket-booking-system-0jcg.onrender.com/api/health` returns 503 with `db: down` (service is running, DB connection/env is not wired correctly).
- PostgreSQL target provided by user: reachable; Prisma migrations and seed were applied successfully during this audit.
- Required Render env vars: `DATABASE_URL`, `DIRECT_DATABASE_URL`, `JWT_SECRET` (>=32 chars), `NODE_ENV=production`, `CORS_ORIGIN=https://event-ticket-booking-system-nu.vercel.app` (or include it), and seed/admin vars as needed.
- After fixing Render DB env and restarting the service, smoke-test: health, register/login, book/cancel, admin CRUD.

### Render service settings

| Setting       | Value                                                                                                       |
| ------------- | ----------------------------------------------------------------------------------------------------------- |
| Runtime       | Node 24                                                                                                     |
| Build command | `npm ci && npx prisma generate && npm run build && npx prisma migrate deploy`                               |
| Start command | `node dist/server.js`                                                                                       |
| Health check  | `/api/health`                                                                                               |
| Env           | `DATABASE_URL` (pooled), `DIRECT_DATABASE_URL` (direct), `JWT_SECRET`, `CORS_ORIGIN`, `NODE_ENV=production` |

The build command runs migrations with `DIRECT_DATABASE_URL`; the runtime adapter
uses the pooled `DATABASE_URL`.

### Render PostgreSQL settings

- Create a Render PostgreSQL instance in the same region as the API where possible.
- Use the **internal** connection string for `DATABASE_URL` when the API runs in
  Render; use the **external** connection string only for local migrations/tools.
- Set `DIRECT_DATABASE_URL` to the same direct connection string (Render does not
  require a separate pooler for this workload).
- Require TLS (`sslmode=require`).
- Run `npx prisma migrate deploy` once against the database, then seed demo data
  only when `SEED_DEMO_DATA=true`.
- Keep the instance awake during the demo, or disclose cold starts.

### Deploy runbook

1. Merge to `main`; CI must be green.
2. Render builds and runs `prisma migrate deploy`.
3. Render starts the new instance; health check passes.
4. Vercel builds the SPA and applies the rewrite.
5. Smoke test in an incognito window:
   - `GET /api/health` → 200
   - register → login → book → cancel
   - admin create → edit → add seats → delete
6. Capture screenshots and update the test report.
7. Tag the release if desired.

### Rollback

- **SPA:** promote the previous Vercel deployment.
- **API:** redeploy the previous Render deploy.
- **Database:** migrations should be backward-compatible. For a destructive
  change, use a two-phase migration (add → backfill → switch → drop). Render
  PostgreSQL backups/PITR are the recovery path when enabled.
- **Secrets:** rotate `JWT_SECRET` invalidates all sessions (acceptable during an
  incident).

---

## 6. Configuration and secrets

| Variable                         | Local                   | CI        | Production                  |
| -------------------------------- | ----------------------- | --------- | --------------------------- |
| `DATABASE_URL`                   | Docker                  | service   | Render internal URL         |
| `DIRECT_DATABASE_URL`            | same as local           | service   | Render external/direct URL  |
| `TEST_DATABASE_URL`              | Docker test DB          | service   | —                           |
| `JWT_SECRET`                     | random 48 bytes         | CI-only   | platform secret             |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | `.env`                  | seed only | seed only                   |
| `CORS_ORIGIN`                    | `http://localhost:5173` | —         | frontend origin (if needed) |
| `SEED_DEMO_DATA`                 | `true`                  | `true`    | `false`                     |

Rules:

- `.env` is git-ignored; `.env.example` has placeholders.
- Never log secrets; pino redacts auth headers and cookies.
- Rotate the JWT secret before sharing the repo if it was ever committed.
- Production admin password is generated and stored in the platform secret store.

---

## 7. Git workflow and commit conventions

- **Trunk-based:** small commits to `main`; optional short-lived `feat/*` branches.
- **Conventional Commits:** `feat|fix|test|refactor|chore|docs|ci|style|perf(scope): summary`.
- **Red-green-refactor narrative:** `test:` commit before `feat:` commit.
- **AI co-author trailer** on every AI-assisted commit:

```text
feat(bookings): implement transactional ticket booking

Locks the event row, checks start time and availability, snapshots the
unit price, and inserts the booking atomically.

Co-authored-by: OpenCode <opencode@users.noreply.github.com>
```

- Run `git log --oneline --graph` before submission and read it as a story.
- Never rewrite history after submission.
- Tag the final submission: `git tag v1.0.0-submission`.

---

## 8. Observability

| Signal      | Implementation                                                        |
| ----------- | --------------------------------------------------------------------- |
| Access logs | `pino-http`: method, path, status, duration, request ID               |
| Errors      | Central handler logs code, stack, request ID; client sees generic 500 |
| Health      | `/api/health` pings the DB with a timeout (2s)                        |
| Startup     | Log environment (not secrets), port, version                          |
| Shutdown    | Graceful `SIGTERM`: stop accepting, close server, disconnect Prisma   |

Future: OpenTelemetry traces, Prometheus metrics, Sentry. Out of scope for 72 h.

---

## 9. Release checklist

- [ ] CI green on `main`
- [ ] Migrations applied successfully
- [ ] `/api/health` returns 200 with `db: up`
- [ ] Register/login/book/cancel smoke test passes
- [ ] Admin CRUD smoke test passes
- [ ] Cookie is `HttpOnly`, `Secure`, `SameSite=Lax`
- [ ] No secrets in the repo or client bundle
- [ ] Screenshots updated
- [ ] Test report updated
- [ ] `prompts/` exported
- [ ] Submission link/bundle verified

---

## 10. Troubleshooting

| Symptom                         | Likely cause                      | Fix                                                                   |
| ------------------------------- | --------------------------------- | --------------------------------------------------------------------- |
| `P1001` cannot reach DB         | Docker not up / wrong URL         | `docker compose up -d db`; check `DATABASE_URL`                       |
| Prisma client import fails      | Not generated / wrong output path | `npx prisma generate`; import from `src/generated/prisma/client.js`   |
| `prisma migrate` ignores `.env` | Prisma 7 no longer auto-loads     | `prisma.config.ts` explicitly loads `../.env` then `.env` with dotenv |
| Cookie missing in production    | Cross-site cookie blocked         | Use the same-origin rewrite; verify `Set-Cookie`                      |
| CORS error locally              | Missing credentials/origin        | Allow `http://localhost:5173`, `credentials: true`                    |
| 401 after login                 | Cookie not sent / token expired   | Check `credentials: "include"`, clock, `JWT_EXPIRES_IN`               |
| E2E flakes on time              | Real clock near a boundary        | Seed relative to now; inject fixed clock in API tests                 |
| CI migration drift              | Edited an applied migration       | Add a new migration; never edit applied ones                          |
| Render cold start               | Free tier sleeps                  | Wake before demo; disclose in README                                  |
