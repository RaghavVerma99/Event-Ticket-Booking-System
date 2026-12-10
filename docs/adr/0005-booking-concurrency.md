# ADR-0005 — Booking Concurrency

- **Status:** Accepted
- **Date:** 2026-12-10

## Context

Booking must never oversell. A naive read-check-write sequence allows two
concurrent requests to both observe the last seat and both write, losing an
update. The brief also requires clear errors and unchanged seats on failure.

## Decision

Use a **pessimistic row lock inside a single transaction**:

```text
BEGIN
SELECT * FROM events WHERE id = $1 FOR UPDATE
  → not found/deleted     → 404 EVENT_NOT_FOUND
  → startsAt <= clock.now → 409 EVENT_STARTED
  → seats < tickets       → 409 TICKETS_EXCEED_AVAILABILITY
UPDATE events SET seatsAvailable = seatsAvailable - $tickets
INSERT booking (unitPrice snapshot, totalPrice, CONFIRMED)
COMMIT
```

Cancellation uses the same pattern with a fixed lock order:

```text
BEGIN
SELECT booking FOR UPDATE
  → not found / not owner / cancelled / started → typed error
SELECT event FOR UPDATE
UPDATE booking SET status = CANCELLED, cancelledAt = now()
UPDATE event SET seatsAvailable = seatsAvailable + tickets
COMMIT
```

Rules:

- Keep transactions short; no network calls, hashing, or I/O inside.
- Lock order is always booking → event (cancel) or event only (book/add-seats).
- Map transaction timeouts to a retryable `503 SERVICE_UNAVAILABLE`.
- Prove correctness with a 20-request integration test against real PostgreSQL.

## Consequences

**Positive**

- Correct under concurrency; clear, differentiated errors.
- Contention is per event, so hot events serialise without blocking others.
- The invariant is easy to test: successes × tickets + remaining = initial seats.

**Negative**

- A long transaction can hold a lock; keep it minimal.
- Throughput for a single very hot event is bounded by lock duration.
- Requires raw SQL/`$transaction` rather than a single Prisma call.

## Alternatives considered

| Alternative | Why not |
|---|---|
| Read → check → write | Loses updates; oversells |
| Atomic `UPDATE ... WHERE seats >= n` | Correct, but coarse error diagnosis |
| Optimistic version + retry | Adds retry loops and user-visible complexity |
| `SERIALIZABLE` isolation | Correct but requires retry handling; overkill here |
| Queue/worker per event | Strong at scale, too much for 72 hours |

## References

- `docs/04-architecture.md` §7
- `docs/07-testing-strategy.md` §6
- PostgreSQL explicit locking: <https://www.postgresql.org/docs/current/explicit-locking.html>
