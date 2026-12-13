# 05 — Data Model

**Database:** PostgreSQL 18
**ORM:** Prisma 7.10.1 with `@prisma/adapter-pg`
**Money:** integer INR (whole rupees) — no floating point
**Time:** `timestamptz`, stored UTC, rendered in the user's locale

---

## 1. Entity-relationship diagram

```mermaid
erDiagram
  User ||--o{ Booking : places
  Event ||--o{ Booking : receives

  User {
    uuid id PK
    varchar name
    varchar email UK
    varchar passwordHash
    enum role
    timestamptz createdAt
    timestamptz updatedAt
  }

  Event {
    uuid id PK
    varchar code UK
    varchar name
    varchar venue
    varchar category
    timestamptz startsAt
    int price
    int seatsAvailable
    timestamptz deletedAt
    timestamptz createdAt
    timestamptz updatedAt
  }

  Booking {
    uuid id PK
    uuid userId FK
    uuid eventId FK
    int tickets
    int unitPrice
    int totalPrice
    enum status
    timestamptz bookedAt
    timestamptz cancelledAt
  }
```

---

## 2. Prisma schema (target)

`backend/prisma/schema.prisma`

```prisma
generator client {
  provider = "prisma-client"
  output   = "../src/generated/prisma"
}

datasource db {
  provider = "postgresql"
  // Prisma 7: connection URL is configured in prisma.config.ts
}

enum Role {
  USER
  ADMIN
}

enum BookingStatus {
  CONFIRMED
  CANCELLED
}

model User {
  id           String    @id @default(uuid()) @db.Uuid
  name         String    @db.VarChar(120)
  email        String    @unique @db.VarChar(254)
  passwordHash String    @db.VarChar(255)
  role         Role      @default(USER)
  createdAt    DateTime  @default(now()) @db.Timestamptz(3)
  updatedAt    DateTime  @updatedAt @db.Timestamptz(3)

  bookings Booking[]

  @@index([role])
  @@map("users")
}

model Event {
  id             String    @id @default(uuid()) @db.Uuid
  code           String    @unique @db.VarChar(50)
  name           String    @db.VarChar(160)
  venue          String    @db.VarChar(160)
  category       String    @db.VarChar(50)
  startsAt       DateTime  @db.Timestamptz(3)
  price          Int
  seatsAvailable Int
  deletedAt      DateTime? @db.Timestamptz(3)
  createdAt      DateTime  @default(now()) @db.Timestamptz(3)
  updatedAt      DateTime  @updatedAt @db.Timestamptz(3)

  bookings Booking[]

  @@index([startsAt])
  @@index([category])
  @@index([venue])
  @@index([deletedAt, startsAt])
  @@map("events")
}

model Booking {
  id          String        @id @default(uuid()) @db.Uuid
  userId      String        @db.Uuid
  eventId     String        @db.Uuid
  tickets     Int
  unitPrice   Int
  totalPrice  Int
  status      BookingStatus @default(CONFIRMED)
  bookedAt    DateTime      @default(now()) @db.Timestamptz(3)
  cancelledAt DateTime?     @db.Timestamptz(3)

  user  User  @relation(fields: [userId], references: [id], onDelete: Restrict)
  event Event @relation(fields: [eventId], references: [id], onDelete: Restrict)

  @@index([userId, bookedAt])
  @@index([eventId])
  @@index([status])
  @@map("bookings")
}
```

> Prisma 7 requires `"type": "module"` in `package.json`, a generated client
> path, and a driver adapter. See [`03-research.md`](03-research.md#7-version-specific-gotchas-read-before-coding).

### `prisma.config.ts`

```ts
import "dotenv/config";
import { defineConfig, env } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // CLI/migrations use the direct connection; the runtime uses DATABASE_URL.
    url: env("DIRECT_DATABASE_URL"),
  },
});
```

Local `.env` sets `DIRECT_DATABASE_URL` equal to `DATABASE_URL`. On Render PostgreSQL, use the
direct (non-pooled) URL for migrations and the pooled URL for the API.

### Prisma client with the pg adapter

```ts
import { PrismaClient } from "../generated/prisma/client.js";
import { PrismaPg } from "@prisma/adapter-pg";
import { env } from "../config/env.js";

const adapter = new PrismaPg({ connectionString: env.DATABASE_URL });

export const prisma = new PrismaClient({ adapter });
```

---

## 3. Database constraints (custom SQL migration)

Prisma does not model `CHECK` constraints, so add them in a dedicated migration
after the initial schema migration.

```sql
-- 2026xxxx_add_domain_constraints/migration.sql

-- Users
ALTER TABLE users
  ADD CONSTRAINT users_email_lowercase CHECK (email = lower(email)),
  ADD CONSTRAINT users_name_not_blank CHECK (length(btrim(name)) > 0);

-- Events
ALTER TABLE events
  ADD CONSTRAINT events_code_uppercase CHECK (code = upper(code)),
  ADD CONSTRAINT events_code_not_blank CHECK (length(btrim(code)) > 0),
  ADD CONSTRAINT events_name_not_blank CHECK (length(btrim(name)) > 0),
  ADD CONSTRAINT events_venue_not_blank CHECK (length(btrim(venue)) > 0),
  ADD CONSTRAINT events_category_not_blank CHECK (length(btrim(category)) > 0),
  ADD CONSTRAINT events_price_non_negative CHECK (price >= 0),
  ADD CONSTRAINT events_seats_non_negative CHECK ("seatsAvailable" >= 0);

-- Bookings
ALTER TABLE bookings
  ADD CONSTRAINT bookings_tickets_positive CHECK (tickets >= 1),
  ADD CONSTRAINT bookings_unit_price_non_negative CHECK ("unitPrice" >= 0),
  ADD CONSTRAINT bookings_total_matches CHECK ("totalPrice" = "unitPrice" * tickets),
  ADD CONSTRAINT bookings_cancel_consistency CHECK (
    (status = 'CONFIRMED' AND "cancelledAt" IS NULL) OR
    (status = 'CANCELLED' AND "cancelledAt" IS NOT NULL)
  );
```

These are **backstops**, not the primary UX. Services still return clear errors;
the constraints prevent corrupt writes from any path, including future code.

---

## 4. Field semantics and invariants

### User

| Field                     | Rule                                                  |
| ------------------------- | ----------------------------------------------------- |
| `id`                      | UUID v4, immutable                                    |
| `name`                    | 1–120 chars after trim                                |
| `email`                   | Trimmed, lowercased, valid email, ≤ 254 chars, unique |
| `passwordHash`            | bcrypt hash, never returned by the API                |
| `role`                    | `USER` by default; `ADMIN` only via seed              |
| `createdAt` / `updatedAt` | UTC timestamps                                        |

### Event

| Field                     | Rule                                                                                                         |
| ------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `id`                      | UUID v4                                                                                                      |
| `code`                    | Trimmed, uppercased, 1–50 chars, `[A-Z0-9_-]`, unique                                                        |
| `name`                    | 1–160 chars                                                                                                  |
| `venue`                   | 1–160 chars                                                                                                  |
| `category`                | 1–50 chars, free text (concert, conference, sports, theatre, …)                                              |
| `startsAt`                | ISO-8601 with offset; stored UTC; booking requires `> now()`                                                 |
| `price`                   | Integer ≥ 0, INR                                                                                             |
| `seatsAvailable`          | Integer ≥ 0; created from the requested seats; decremented by booking, incremented by cancellation/add-seats |
| `deletedAt`               | Null = active; non-null = soft-deleted, hidden from reads/bookings                                           |
| `createdAt` / `updatedAt` | UTC timestamps                                                                                               |

### Booking

| Field         | Rule                                      |
| ------------- | ----------------------------------------- |
| `id`          | UUID v4                                   |
| `userId`      | FK to `users.id`; the booker              |
| `eventId`     | FK to `events.id`; the booked event       |
| `tickets`     | Integer ≥ 1; ≤ seats at booking time      |
| `unitPrice`   | Snapshot of `event.price` at booking time |
| `totalPrice`  | `unitPrice × tickets`, immutable          |
| `status`      | `CONFIRMED` or `CANCELLED`                |
| `bookedAt`    | Server time at insertion                  |
| `cancelledAt` | Set only when cancelled; null otherwise   |

**Immutability:** bookings are never updated except for the cancellation fields.
There is no API to edit tickets or price after creation.

---

## 5. Index rationale

| Index                         | Supports                                           |
| ----------------------------- | -------------------------------------------------- |
| `users.email` unique          | Login/register lookup, duplicate prevention        |
| `users.role`                  | Admin filtering/reporting (low cardinality, cheap) |
| `events.code` unique          | Duplicate-code rule, lookup by code                |
| `events.startsAt`             | Upcoming list ordering and range filters           |
| `events.category`             | Category filter                                    |
| `events.venue`                | Venue filter (prefix/exact; substring still scans) |
| `events(deletedAt, startsAt)` | The dominant catalogue predicate                   |
| `bookings(userId, bookedAt)`  | My-bookings query, newest first                    |
| `bookings(eventId)`           | Event booking checks/reporting                     |
| `bookings.status`             | Operational filtering                              |

**Production enhancement (stretch):**

```sql
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX events_name_trgm_idx     ON events USING gin (name gin_trgm_ops);
CREATE INDEX events_venue_trgm_idx    ON events USING gin (venue gin_trgm_ops);
CREATE INDEX events_category_trgm_idx ON events USING gin (category gin_trgm_ops);
```

This makes `ILIKE '%term%'` index-assisted. Not needed at demo scale; documented
to show awareness of the query plan.

---

## 6. Transaction boundaries

| Operation    | Boundary                                                                                                 | Locking                   |
| ------------ | -------------------------------------------------------------------------------------------------------- | ------------------------- |
| Register     | Single insert + unique constraint                                                                        | None                      |
| Login        | Read user                                                                                                | None                      |
| Create event | Single insert + unique constraint                                                                        | None                      |
| Update event | Read + update; unique constraint handles races                                                           | None                      |
| Add seats    | Atomic `UPDATE ... SET seatsAvailable = seatsAvailable + n`                                              | Row update lock           |
| Book         | `BEGIN; conditional UPDATE event WHERE seatsAvailable>=tickets AND startsAt>now; INSERT booking; COMMIT` | Atomic conditional update |
| Cancel       | `BEGIN; verify booking; conditional UPDATE booking CONFIRMED->CANCELLED; UPDATE event seats+; COMMIT`    | Guarded status transition |
| Delete event | Atomic `UPDATE ... SET deletedAt = now() WHERE deletedAt IS NULL`                                        | Row update lock           |

**Isolation:** default `READ COMMITTED` with atomic conditional updates is sufficient.
The conditional decrement is the no-oversell invariant; the service reads the event
after a zero-count update to return a precise 404/409 error. Transient transaction
conflicts (`P2034`/`P2028`) are retried a small bounded number of times.

**Idempotency:** cancellation is **not** idempotent by design — a second attempt
returns `409 BOOKING_ALREADY_CANCELLED`, proving the rule (BR-10). Booking is not
idempotent either; each successful request creates a new booking.

---

## 7. Soft delete

`DELETE /api/events/:id` sets `deletedAt`. Consequences:

- Event disappears from list/search/detail and cannot be booked.
- Existing bookings remain readable, with the event summary still available.
- The event code stays reserved (no accidental reuse).
- A user may still cancel a booking before the event starts; seats are returned to
  a hidden event. This is harmless and preserves the cancellation contract.
- An admin restore endpoint is a future enhancement.

Alternative considered: hard delete with `ON DELETE CASCADE` (loses booking
history) or `RESTRICT` (admin cannot delete events with bookings). Soft delete
satisfies the brief's "delete" intent while preserving history. See
[ADR-0009](adr/0009-soft-delete-events.md).

---

## 8. Migrations

```bash
# Local: create/apply a migration
npx prisma migrate dev --name init

# Add the CHECK constraints migration manually, then:
npx prisma migrate dev --name add_domain_constraints

# Regenerate the client (Prisma 7 does not auto-generate)
npx prisma generate

# Seed (Prisma 7 does not auto-seed)
npx prisma db seed

# Production: apply committed migrations only
npx prisma migrate deploy
```

Rules:

- Commit `prisma/migrations/` and `prisma/schema.prisma`.
- Never edit an applied migration; add a new one.
- Never use `db push` against production.
- Run `migrate deploy` before starting the new API instance.
- Take a Render PostgreSQL backup before destructive changes.

---

## 9. Seed strategy

`backend/prisma/seed.ts` is idempotent:

1. Validate `ADMIN_EMAIL`/`ADMIN_PASSWORD`; upsert the admin with a bcrypt hash.
2. If `SEED_DEMO_DATA=true`, upsert a demo attendee from
   `DEMO_USER_EMAIL`/`DEMO_USER_PASSWORD` and 10–12 events:
   - multiple categories, venues, dates, and price bands;
   - one sold-out event;
   - one past event (to exercise booking rejection);
   - one soft-deleted event (to prove filtering).
3. Optionally create a few demo bookings for the attendee.
4. Print a summary without logging secrets.

Seed data is for local/demo only. Production should run with
`SEED_DEMO_DATA=false` and a strong admin password supplied via secrets.

---

## 10. Data privacy and retention

- Stored PII is limited to name and email.
- Passwords are bcrypt hashes; plaintext never leaves the request boundary.
- Logs redact `authorization`, `cookie`, `password`, `token`, and request bodies
  containing credentials.
- Bookings are retained for audit; there is no user-deletion endpoint in scope.
- A production privacy policy would define retention and deletion; out of scope.

---

## 11. Capacity and scaling notes

- Demo scale: thousands of events, tens of thousands of bookings — PostgreSQL
  handles this comfortably with the indexes above.
- Booking contention is naturally partitioned per event row.
- Hot events with thousands of concurrent buyers would need a queue or
  atomic counter with retry/backoff; documented, not built.
- Offset pagination degrades at high page numbers; keyset pagination is the
  upgrade path.
- Read replicas and Redis caching are unnecessary at this scale.
