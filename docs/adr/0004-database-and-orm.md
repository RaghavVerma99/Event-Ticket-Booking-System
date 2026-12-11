# ADR-0004 — Database and ORM

- **Status:** Accepted
- **Date:** 2026-12-10

## Context

The domain is relational: users place bookings for events, with uniqueness,
availability, and ownership rules. The database must be persistent, support
transactions and constraints, and be easy to run locally and deploy to a free
tier. The ORM should keep the schema readable and the migration story credible.

## Decision

- **PostgreSQL 18** as the database.
- **Prisma 7.10.1** with the `prisma-client` generator, a required `output`, and
  the `@prisma/adapter-pg` driver adapter.
- `prisma.config.ts` holds the datasource URL and seed command.
- Store money as **integer INR** (whole rupees), not floats.
- Store timestamps as `timestamptz` in UTC.
- Add `CHECK` constraints in a custom SQL migration for:
  - non-negative price and seats,
  - tickets ≥ 1,
  - `totalPrice = unitPrice × tickets`,
  - cancellation consistency,
  - uppercase codes and lowercase emails.
- Soft-delete events with `deletedAt`.
- Use committed migrations (`prisma migrate deploy`) in every environment.

## Consequences

**Positive**

- Real constraints and transactions make the business rules enforceable.
- Row locks enable a correct booking implementation.
- Prisma's schema is a readable source of truth; migrations are reviewable.
- Neon/Render/local Docker all support the same PostgreSQL version.

**Negative**

- Prisma 7 setup is more involved: ESM, generated client output, adapter,
  `prisma.config.ts`, no auto-generate/seed.
- `CHECK` constraints need raw SQL migrations.
- PostgreSQL is heavier than SQLite for a small demo.

## Alternatives considered

| Alternative    | Why not                                                                |
| -------------- | ---------------------------------------------------------------------- |
| SQLite         | Weak concurrency story; less production-like                           |
| MongoDB        | Relational invariants and transactions are central here                |
| Drizzle ORM    | Good option, but Prisma's schema/migrations are more reviewer-friendly |
| Raw `pg` + SQL | Maximum control, more mapping code and slower TDD                      |
| Prisma 8 RC    | Not stable for a time-boxed submission                                 |

## References

- `docs/05-data-model.md`
- `docs/03-research.md` §7
- Prisma 7 upgrade guide: <https://www.prisma.io/docs/orm/more/upgrade-guides/upgrading-versions/upgrading-to-prisma-7>
- PostgreSQL locking: <https://www.postgresql.org/docs/current/explicit-locking.html>
