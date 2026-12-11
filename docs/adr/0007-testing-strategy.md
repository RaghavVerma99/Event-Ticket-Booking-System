# ADR-0007 — Testing Strategy

- **Status:** Accepted
- **Date:** 2026-12-10

## Context

TDD is an explicit assessment criterion. Tests must prove business rules,
authorization, transactions, and concurrency, not just exercise code. The suite
must run reliably in CI within a reasonable time.

## Decision

- **Vitest 5** for unit and integration tests (ESM-native, fast, Vite-aligned).
- **Supertest 7** against the exported Express app (no `listen`).
- **Real PostgreSQL 18** for integration tests; migrations applied in setup;
  `TRUNCATE ... CASCADE` before each test; integration files run serially.
- **Injected `Clock`** for deterministic time-dependent rules.
- **React Testing Library + MSW 3** for component tests against the real error
  envelope.
- **Playwright 1.65** for 6–8 critical user journeys.
- **Coverage floors:** backend 80% lines / 75% branches / domain 90%; frontend 70%.
- **CI gates:** format, lint, typecheck, unit, integration, coverage, frontend,
  build, E2E.

## Consequences

**Positive**

- Business rules and concurrency are proven against the real database.
- No sleeps; time tests are deterministic.
- Tests read like requirements and survive refactors.
- Failures are meaningful, not mock artefact.

**Negative**

- Integration tests are slower and need Docker/CI PostgreSQL.
- Serial integration files reduce parallelism.
- Real DB tests need careful isolation and cleanup.

## Alternatives considered

| Alternative                               | Why not                                                            |
| ----------------------------------------- | ------------------------------------------------------------------ |
| Jest                                      | Slower ESM setup; Vitest is native to Vite                         |
| Mocked repository/DB in integration tests | Hides constraint and transaction bugs                              |
| Testcontainers                            | Excellent, but adds startup/time complexity; CI service is simpler |
| Cypress                                   | Playwright has better multi-browser/trace tooling here             |
| 100% coverage target                      | Diminishing returns; rules matter more                             |
| Snapshot-heavy tests                      | Brittle and low-signal                                             |

## References

- `docs/07-testing-strategy.md`
- Vitest: <https://vitest.dev/guide/>
- Playwright: <https://playwright.dev/docs/intro>
- OWASP testing guidance: <https://owasp.org/www-project-web-security-testing-guide/>
