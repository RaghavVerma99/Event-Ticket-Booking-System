# ADR-0001 — Technology Stack

- **Status:** Accepted
- **Date:** 2026-12-10
- **Deciders:** Project author (with AI-assisted research)

## Context

The assessment requires a full-stack event ticket booking system in 72 hours with:

- A REST API in Node/TypeScript, Python, or Ruby.
- A persistent database (not in-memory).
- JWT-based authentication and role-based administration.
- A React + Tailwind SPA.
- Test-driven development and a visible red-green-refactor history.
- CI/CD and, ideally, a live deployment.
- Transparent AI usage.

The stack must optimise for **correctness, speed of feedback, explainability, and
deployment simplicity**, not novelty.

## Decision

Use a TypeScript-first stack:

| Layer      | Choice                                                                     |
| ---------- | -------------------------------------------------------------------------- |
| Runtime    | Node.js 24 LTS                                                             |
| Language   | TypeScript 5.9.3 (Prisma 7 recommendation, not TS 7)                       |
| API        | Express 5.3                                                                |
| ORM        | Prisma 7.10.1 + `@prisma/adapter-pg`                                       |
| Database   | PostgreSQL 18                                                              |
| Validation | Zod 4                                                                      |
| Auth       | `jose` (HS256 JWT), `bcryptjs`                                             |
| Logging    | `pino` / `pino-http`                                                       |
| SPA        | React 19.3, Vite 8.4, Tailwind CSS 4.3, React Router 8.5, TanStack Query 5 |
| Forms      | React Hook Form + Zod resolver                                             |
| Tests      | Vitest 5, Supertest 7, React Testing Library, MSW 3, Playwright 1.65       |
| CI/CD      | GitHub Actions                                                             |
| Deploy     | Vercel (SPA) + Render (API) + Neon (PostgreSQL)                            |

## Consequences

**Positive**

- One language across API and UI; shared mental model and types.
- Fast TDD loop with Vitest and Vite.
- PostgreSQL supports the constraints, transactions, and row locks the domain needs.
- The stack is familiar to reviewers and easy to explain.
- Every choice is current and supported on free tiers.

**Negative / risks**

- Prisma 7 is ESM-first and has a new config/generator/adapter setup; budget time
  for this and follow the official v7 guide.
- Splitting SPA and API creates cookie/CORS deployment work; mitigated with a
  same-origin `/api` rewrite and a single-container fallback.
- TypeScript 7 is newer than Prisma's recommendation; pin 5.9.3.

## Alternatives considered

| Alternative      | Why not                                                                 |
| ---------------- | ----------------------------------------------------------------------- |
| Python + FastAPI | Strong TDD story, but loses end-to-end TypeScript with React            |
| Ruby on Rails    | Fast CRUD, but weaker fit with React/TypeScript and less familiar       |
| NestJS           | DI/module ceremony slows the TDD loop at this scope                     |
| Fastify          | Excellent, but Express has broader familiarity and sufficient features  |
| Next.js          | SSR is unnecessary for an authenticated SPA; adds deployment complexity |
| SQLite           | Weak concurrency proof; less production-like                            |
| MongoDB          | Relational booking invariants are easier and safer in PostgreSQL        |
| Prisma 8 RC      | Not stable; unacceptable risk in a 72-hour window                       |
| TypeScript 7     | Prisma 7 recommends 5.9.x; avoid toolchain surprises                    |

## References

- `docs/03-research.md`
- Node.js releases: <https://nodejs.org/dist/index.json>
- PostgreSQL versions: <https://www.postgresql.org/versions.json>
- Prisma 7 upgrade guide: <https://www.prisma.io/docs/orm/more/upgrade-guides/upgrading-versions/upgrading-to-prisma-7>
- Tailwind + Vite: <https://tailwindcss.com/docs/installation/using-vite>
- React Router: <https://reactrouter.com/start/declarative/installation>
