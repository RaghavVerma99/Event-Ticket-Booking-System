# ADR-0009 — Soft Delete for Events

- **Status:** Accepted
- **Date:** 2026-12-10

## Context

Admins must be able to delete events. Bookings reference events, and the brief
requires booking history (user, event, tickets, total, status). A hard delete
would either orphan bookings or destroy history; a restrictive delete would
prevent deleting an event that has bookings.

## Decision

Soft-delete events by setting `deletedAt = now()`.

- All public reads, searches, and booking creation exclude `deletedAt IS NOT NULL`.
- Existing bookings remain readable, including an event summary.
- The event code stays reserved, preventing accidental reuse.
- Deleting an already deleted event returns `404`.
- Cancellation remains allowed before the event starts; seats are returned to the
  hidden event.
- No restore endpoint in the MVP (documented upgrade path).

## Consequences

**Positive**

- Preserves booking history and referential integrity.
- "Delete" still removes the event from the catalogue, satisfying the UX.
- No cascade data loss; no restrictive-delete dead end.

**Negative**

- Queries must consistently filter `deletedAt`; a missed filter is a bug.
- Codes cannot be reused after deletion.
- Storage grows; no automatic purge.
- The database contains rows the admin cannot see without a future archive view.

## Alternatives considered

| Alternative                        | Why not                                    |
| ---------------------------------- | ------------------------------------------ |
| Hard delete + cascade bookings     | Destroys history; poor audit story         |
| Hard delete + `RESTRICT`           | Admin cannot delete an event with bookings |
| Archive table                      | More complex; two sources of truth         |
| Status enum instead of `deletedAt` | Similar, but timestamp is more informative |

## References

- `docs/05-data-model.md` §7
- `docs/06-api-spec.md` §3.6
