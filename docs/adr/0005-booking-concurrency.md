# ADR-0005 — Booking Concurrency

- **Status:** Accepted
- **Date:** 2026-12-10

## Context

Booking must never oversell. A naive read-check-write sequence allows two
concurrent requests to both observe the last seat and both write, losing an
update. The brief also requires clear errors and unchanged seats on failure.

## Decision

Use a **single database transaction with an atomic conditional seat decrement**
(Prisma ORM `updateMany`), not raw SQL row locks:

```text
BEGIN
UPDATE events
  SET seatsAvailable = seatsAvailable - tickets
  WHERE id = $event
    AND deletedAt IS NULL
    AND startsAt > now
    AND seatsAvailable >= tickets
→ if count == 0: read event to return a precise 404/409 error
INSERT booking (unitPrice snapshot, totalPrice, CONFIRMED)
COMMIT
```

Cancellation uses a transaction with guarded status transition:

```text
BEGIN
SELECT booking; verify owner + CONFIRMED + event not started
UPDATE booking SET status=CANCELLED WHERE id=$b AND status=CONFIRMED
  → if count == 0: 409 BOOKING_ALREADY_CANCELLED
UPDATE event SET seatsAvailable = seatsAvailable + tickets
COMMIT
```

Rules:

- Keep transactions short; no network calls, hashing, or I/O inside.
- Use the conditional `WHERE seatsAvailable >= tickets` guard as the concurrency invariant.
- Retry transient transaction conflicts (`P2034`/`P2028`) a small bounded number of times.
- Prove correctness with a concurrent integration test against real PostgreSQL.

## Consequences

**Positive**

- Correct under concurrency; clear, differentiated errors.
- Contention is per event, so hot events serialise without blocking others.
- The invariant is easy to test: successes × tickets + remaining = initial seats.

**Negative**

- Error diagnosis after a zero-count update needs a follow-up read.
- Transaction conflicts under heavy contention need bounded retries.
- A single very hot event still serialises at the row level in PostgreSQL.

## Alternatives considered

| Alternative                                              | Why not                                            |
| -------------------------------------------------------- | -------------------------------------------------- |
| Read → check → write                                     | Loses updates; oversells                           |
| Atomic `UPDATE ... WHERE seats >= n` (no follow-up read) | Coarse error diagnosis                             |
| Optimistic version + retry                               | Adds retry loops and user-visible complexity       |
| `SERIALIZABLE` isolation                                 | Correct but requires retry handling; overkill here |
| Queue/worker per event                                   | Strong at scale, too much for 72 hours             |

## References

- `docs/04-architecture.md` §7
- `docs/07-testing-strategy.md` §6
- PostgreSQL explicit locking: <https://www.postgresql.org/docs/current/explicit-locking.html>
