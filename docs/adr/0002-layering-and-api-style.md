# ADR-0002 — Layering and API Style

- **Status:** Accepted
- **Date:** 2026-12-10

## Context

The API has ~15 endpoints covering auth, events, and bookings. The assessment
rewards clean code, SOLID, and explainability, but the 72-hour window punishes
speculative abstraction. The business rules (availability, ownership, start time,
price snapshot) must be testable without HTTP or a database.

## Decision

Build a **modular monolith with layered/hexagonal-lite architecture**:

```text
interfaces/http  →  application  →  domain
                         ↓
                  ports (interfaces)
                         ↑
                  infrastructure (Prisma, bcrypt, jose, clock)
```

- `interfaces/http`: routes, controllers, middleware, Zod schemas, response mappers.
- `application`: use cases and transaction orchestration.
- `domain`: entities, invariants, typed errors, pure helpers; no framework imports.
- `infrastructure`: repository implementations, hashing, tokens, clock.
- `app.ts` exports `buildApp(deps)`; `server.ts` owns env, DB connection, `listen`,
  and graceful shutdown. Tests import the app without opening a port.
- One error hierarchy (`AppError` + subclasses) mapped to one HTTP envelope.
- Zod validates at the boundary; DB constraints are a backstop.
- `PUT` accepts partial bodies (pragmatic PUT) to keep the UI and tests forgiving.
- List endpoints return top-level arrays; pagination metadata travels in headers.

## Consequences

**Positive**

- Domain rules are unit-testable with no I/O.
- Swapping Prisma for raw SQL/Drizzle only touches infrastructure.
- Controllers stay thin; services read like use cases.
- The app factory makes Supertest integration tests trivial.

**Negative**

- More files than a transaction-script Express app.
- Mappers and ports add a small amount of ceremony.
- Partial PUT is not strict REST; documented as a deliberate choice.

## Alternatives considered

| Alternative                                  | Why not                                                             |
| -------------------------------------------- | ------------------------------------------------------------------- |
| Framework-centric NestJS modules             | Ceremony outweighs benefits at this size                            |
| Transaction scripts in controllers           | Fast initially, but business rules become untestable and duplicated |
| Full hexagonal with separate domain packages | Overkill for 72 hours                                               |
| CQRS/event sourcing                          | No requirement; high complexity                                     |
| GraphQL                                      | The brief specifies REST endpoints                                  |

## References

- `docs/04-architecture.md`
- `docs/06-api-spec.md`
