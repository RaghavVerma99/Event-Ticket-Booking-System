# 06 — REST API Specification

**Base URL:** `/api`
**Format:** JSON (`application/json; charset=utf-8`)
**Auth:** JWT via httpOnly cookie **or** `Authorization: Bearer <token>`
**IDs:** UUID v4
**Money:** integer INR (whole rupees)
**Timestamps:** ISO-8601, UTC in responses
**Pagination:** `page` / `limit` query params; metadata in headers
**Canonical contract:** [`openapi.yaml`](openapi.yaml)

---

## 1. Conventions

### 1.1 Authentication

- `POST /api/auth/register` and `POST /api/auth/login` set:
  `Set-Cookie: access_token=<jwt>; HttpOnly; Path=/; SameSite=Lax; Max-Age=3600; Secure` (Secure in production).
- The same token is returned in the response body for API clients/tests.
- Protected endpoints accept either the cookie or `Authorization: Bearer <jwt>`.
- Tokens expire after 60 minutes. Logout clears the cookie.
- `401` = no/invalid/expired credentials. `403` = authenticated but not allowed.

### 1.2 Response shapes

- Single resources: the resource object directly.
- List resources: a **top-level JSON array**.
- Pagination metadata: `X-Total-Count`, `X-Page`, `X-Limit` response headers.
- Errors: one envelope (below).
- `204` responses have no body.

> Rationale for top-level arrays: the brief describes "a list of all upcoming
> events" without prescribing an envelope. Arrays keep the contract simple and
> easy to consume; headers avoid polluting the payload. See A-11 in the audit.

### 1.3 Error envelope

```json
{
  "error": {
    "code": "TICKETS_EXCEED_AVAILABILITY",
    "message": "Only 3 seats are available.",
    "details": { "requested": 5, "available": 3 },
    "requestId": "9f1c2a7e-..."
  }
}
```

`code` is stable and machine-readable. `message` is human-readable. `details` is
optional. `requestId` is always present in production.

### 1.4 Accepted field aliases

The brief does not prescribe JSON field names. The canonical names below are used
in responses and documentation; request bodies also accept common aliases, which
are normalised in the Zod schema:

| Canonical        | Accepted aliases        |
| ---------------- | ----------------------- |
| `code`           | `eventCode`             |
| `name`           | `title`                 |
| `venue`          | `location`              |
| `startsAt`       | `dateTime`              |
| `price`          | `ticketPrice`           |
| `seatsAvailable` | `seats`                 |
| `from` / `to`    | `startDate` / `endDate` |

If both a canonical field and its alias are supplied, the canonical field wins.
Aliases are an intentional compatibility layer, not separate behaviours.

### 1.5 Status codes

| Code  | Meaning                                                             |
| ----- | ------------------------------------------------------------------- |
| `200` | Success (read/update/cancel/add-seats)                              |
| `201` | Created (register, create event, book)                              |
| `204` | No content (logout, delete)                                         |
| `400` | Validation error / malformed request                                |
| `401` | Missing, invalid, or expired authentication                         |
| `403` | Authenticated but forbidden (role/ownership/CSRF origin)            |
| `404` | Resource not found                                                  |
| `409` | Business conflict (duplicate, sold out, started, already cancelled) |
| `413` | Payload too large                                                   |
| `429` | Rate limited                                                        |
| `500` | Unexpected server error                                             |
| `503` | Dependency unavailable (e.g., database)                             |

---

## 2. Auth endpoints

### 2.1 `POST /api/auth/register`

Creates an attendee. Always assigns `USER`, regardless of any `role` in the body.

**Request**

```json
{
  "name": "Asha Rao",
  "email": "asha@example.com",
  "password": "Password123!"
}
```

**Validation**

| Field      | Rules                                                  |
| ---------- | ------------------------------------------------------ |
| `name`     | string, 1–120 chars after trim                         |
| `email`    | valid email, ≤ 254 chars, normalised lowercase, unique |
| `password` | string, 8–72 bytes; no composition rules beyond length |
| `role`     | ignored if supplied                                    |

**Response `201`**

```json
{
  "user": {
    "id": "6f1a2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d",
    "name": "Asha Rao",
    "email": "asha@example.com",
    "role": "USER",
    "createdAt": "2026-12-10T18:30:00.000Z"
  },
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

Headers: `Set-Cookie: access_token=...; HttpOnly; Path=/; SameSite=Lax`.

**Errors:** `400 VALIDATION_ERROR`, `409 EMAIL_TAKEN`, `429 RATE_LIMITED`.

---

### 2.2 `POST /api/auth/login`

**Request**

```json
{ "email": "asha@example.com", "password": "Password123!" }
```

**Response `200`** — same shape as register.

**Errors:** `400 VALIDATION_ERROR`, `401 INVALID_CREDENTIALS` (generic; never
reveals whether the email exists), `429 RATE_LIMITED`.

---

### 2.3 `POST /api/auth/logout`

Requires authentication. Clears the cookie. Idempotent.

**Response `204`** with `Set-Cookie: access_token=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax`.

---

### 2.4 `GET /api/auth/me`

Requires authentication.

**Response `200`**

```json
{
  "id": "6f1a2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d",
  "name": "Asha Rao",
  "email": "asha@example.com",
  "role": "USER",
  "createdAt": "2026-12-10T18:30:00.000Z"
}
```

**Errors:** `401 UNAUTHENTICATED`, `401 INVALID_TOKEN`.

---

## 3. Event endpoints

### Event resource

```json
{
  "id": "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d",
  "code": "SUMMIT-2027",
  "name": "Product Summit 2027",
  "venue": "Grand Hyatt, Mumbai",
  "category": "conference",
  "startsAt": "2027-03-14T03:30:00.000Z",
  "price": 1500,
  "seatsAvailable": 100,
  "createdAt": "2026-12-10T18:30:00.000Z",
  "updatedAt": "2026-12-10T18:30:00.000Z"
}
```

`startsAt` is accepted with any valid offset (e.g. `+05:30`) and returned in UTC.
Soft-deleted events are never returned.

### 3.1 `GET /api/events`

Public. Returns **upcoming, non-deleted** events ordered by `startsAt` ascending.
Authenticated admins may pass `includePast=true` to include past events; the flag
is ignored for anonymous and non-admin callers.

| Query         | Type    | Default    | Rules                       |
| ------------- | ------- | ---------- | --------------------------- |
| `page`        | integer | `1`        | ≥ 1                         |
| `limit`       | integer | `20`       | 1–100                       |
| `sort`        | enum    | `startsAt` | `startsAt`, `price`, `name` |
| `order`       | enum    | `asc`      | `asc`, `desc`               |
| `includePast` | boolean | `false`    | admin-only; include past    |

**Response `200`** — array of Event; headers `X-Total-Count`, `X-Page`, `X-Limit`.

```json
[
  {
    "id": "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d",
    "code": "SUMMIT-2027",
    "name": "Product Summit 2027",
    "venue": "Grand Hyatt, Mumbai",
    "category": "conference",
    "startsAt": "2027-03-14T03:30:00.000Z",
    "price": 1500,
    "seatsAvailable": 100,
    "createdAt": "2026-12-10T18:30:00.000Z",
    "updatedAt": "2026-12-10T18:30:00.000Z"
  }
]
```

---

### 3.2 `GET /api/events/search`

Public. Upcoming, non-deleted events matching **all** supplied filters.

| Query            | Type      | Semantics                                                       |
| ---------------- | --------- | --------------------------------------------------------------- |
| `q`              | string    | case-insensitive substring across name, venue, or category (OR) |
| `name`           | string    | case-insensitive substring on name                              |
| `venue`          | string    | case-insensitive substring on venue                             |
| `category`       | string    | case-insensitive exact match                                    |
| `from`           | date-time | `startsAt >= from`                                              |
| `to`             | date-time | `startsAt <= to`                                                |
| `startDate`      | date-time | alias for `from`                                                |
| `endDate`        | date-time | alias for `to`                                                  |
| `minPrice`       | integer   | `price >= minPrice`, ≥ 0                                        |
| `maxPrice`       | integer   | `price <= maxPrice`, ≥ 0                                        |
| `page` / `limit` | integer   | as above                                                        |
| `sort` / `order` | enum      | as above                                                        |
| `includePast`    | boolean   | `false`; admin-only (ignored for anonymous/non-admin)           |

**Validation:** if both `from` and `to` are present, `from <= to`; if both
`minPrice` and `maxPrice` are present, `minPrice <= maxPrice`; otherwise `400
INVALID_RANGE`. Substring filters treat `%`, `_`, and `\` as literal characters,
not SQL `LIKE` wildcards.

**Response `200`** — array of Event + pagination headers.

**Examples**

```http
GET /api/events/search?q=summit&category=conference&from=2027-01-01T00:00:00Z&to=2027-12-31T23:59:59Z&minPrice=500&maxPrice=2000
```

```http
GET /api/events/search?venue=hyatt&minPrice=1000
```

---

### 3.3 `GET /api/events/:id`

Public. Returns one active event.

**Errors:** `400 VALIDATION_ERROR` (malformed UUID), `404 EVENT_NOT_FOUND`.

---

### 3.4 `POST /api/events`

Requires **ADMIN**.

**Request**

```json
{
  "code": "SUMMIT-2027",
  "name": "Product Summit 2027",
  "venue": "Grand Hyatt, Mumbai",
  "category": "conference",
  "startsAt": "2027-03-14T09:00:00+05:30",
  "price": 1500,
  "seatsAvailable": 100
}
```

**Validation**

| Field            | Rules                                                                  |
| ---------------- | ---------------------------------------------------------------------- |
| `code`           | 1–50 chars after trim; uppercased; `[A-Z0-9_-]`; unique                |
| `name`           | 1–160 chars                                                            |
| `venue`          | 1–160 chars                                                            |
| `category`       | 1–50 chars                                                             |
| `startsAt`       | valid ISO-8601 date-time; past dates allowed (booking will be blocked) |
| `price`          | integer 0–10,000,000                                                   |
| `seatsAvailable` | integer 0–1,000,000                                                    |

**Response `201`** — Event.

**Errors:** `400 VALIDATION_ERROR`, `401`, `403 FORBIDDEN`, `409 EVENT_CODE_TAKEN`.

---

### 3.5 `PUT /api/events/:id`

Requires **ADMIN**. Accepts a **partial** body (pragmatic PUT); supplied fields are
updated, omitted fields are unchanged.

**Request example**

```json
{ "price": 1800, "seatsAvailable": 120 }
```

**Rules**

- At least one field is required.
- `code` uniqueness excludes the event itself; keeping its own code is valid.
- Updating to a code owned by another event → `409 EVENT_CODE_TAKEN`.
- Reducing `seatsAvailable` is allowed but must remain ≥ 0. It does not retroactively
  cancel bookings.
- Soft-deleted events cannot be updated → `404 EVENT_NOT_FOUND`.

**Response `200`** — updated Event.

**Errors:** `400`, `401`, `403`, `404`, `409 EVENT_CODE_TAKEN`.

---

### 3.6 `DELETE /api/events/:id`

Requires **ADMIN**. Soft-deletes the event (`deletedAt = now()`). Existing bookings
are retained. Deleting twice → `404`.

**Response `204`** (no body).

**Errors:** `401`, `403`, `404 EVENT_NOT_FOUND`.

---

## 4. Booking endpoints

### Booking resource

```json
{
  "id": "b2c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d6e",
  "userId": "6f1a2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d",
  "eventId": "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d",
  "tickets": 2,
  "unitPrice": 1500,
  "totalPrice": 3000,
  "status": "CONFIRMED",
  "bookedAt": "2026-12-11T10:15:00.000Z",
  "cancelledAt": null,
  "event": {
    "id": "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d",
    "code": "SUMMIT-2027",
    "name": "Product Summit 2027",
    "venue": "Grand Hyatt, Mumbai",
    "category": "conference",
    "startsAt": "2027-03-14T03:30:00.000Z",
    "price": 1500
  }
}
```

### 4.1 `POST /api/events/:id/book`

Requires authentication.

**Request**

```json
{ "tickets": 2 }
```

**Rules**

1. `tickets` is an integer ≥ 1 (no strings, fractions, `null`, or coercion).
2. Event exists, is not soft-deleted.
3. `startsAt > now()`.
4. `tickets <= seatsAvailable`.
5. Seats are decremented with an atomic conditional update and the booking is
   inserted in the same transaction (no oversell).
6. `unitPrice` snapshots the current event price; `totalPrice = unitPrice × tickets` and must fit a signed 32-bit integer; otherwise `400 INVALID_RANGE` with seats unchanged.
7. Status is `CONFIRMED`; `bookedAt` is server time.

**Response `201`** — Booking.

**Errors**

| Status | Code                                   | When                                                      |
| ------ | -------------------------------------- | --------------------------------------------------------- |
| `400`  | `VALIDATION_ERROR` / `INVALID_TICKETS` | non-integer / < 1                                         |
| `401`  | `UNAUTHENTICATED`                      | no auth                                                   |
| `404`  | `EVENT_NOT_FOUND`                      | unknown or deleted                                        |
| `409`  | `EVENT_STARTED`                        | start time passed                                         |
| `409`  | `SOLD_OUT`                             | 0 seats                                                   |
| `400`  | `INVALID_RANGE`                        | `unitPrice × tickets` exceeds the supported integer range |
| `409`  | `TICKETS_EXCEED_AVAILABILITY`          | requested > available                                     |
| `503`  | `SERVICE_UNAVAILABLE`                  | transaction contention/timeout after bounded retries      |

On every error, `seatsAvailable` is unchanged and no booking is created.

---

### 4.2 `POST /api/events/:id/add-seats`

Requires **ADMIN**.

**Request**

```json
{ "seats": 50 }
```

**Rules:** integer 1–1,000,000; event exists and is not deleted; atomic increment.

**Response `200`** — updated Event.

**Errors:** `400 VALIDATION_ERROR / INVALID_SEATS`, `401`, `403 FORBIDDEN`, `404 EVENT_NOT_FOUND`.

---

### 4.3 `GET /api/bookings/me`

Requires authentication. Returns the current user's bookings, newest first,
including event summaries. Cancelled bookings remain visible.

**Response `200`** — array of Booking.

```json
[
  {
    "id": "b2c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d6e",
    "userId": "6f1a2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d",
    "eventId": "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d",
    "tickets": 2,
    "unitPrice": 1500,
    "totalPrice": 3000,
    "status": "CONFIRMED",
    "bookedAt": "2026-12-11T10:15:00.000Z",
    "cancelledAt": null,
    "event": { "...": "event summary" }
  }
]
```

**Errors:** `401`.

---

### 4.4 `POST /api/bookings/:id/cancel`

Requires authentication and **ownership**.

**Rules**

1. Booking exists → otherwise `404 BOOKING_NOT_FOUND`.
2. Caller owns it → otherwise `403 FORBIDDEN` (do not reveal details).
3. Status is `CONFIRMED` → otherwise `409 BOOKING_ALREADY_CANCELLED`.
4. Event has not started → otherwise `409 EVENT_STARTED`.
5. Mark `CANCELLED`, set `cancelledAt`, increment the event's seats by `tickets`,
   in one transaction with a guarded status transition.

**Response `200`** — the cancelled Booking.

**Errors:** `400`, `401`, `403 FORBIDDEN`, `404 BOOKING_NOT_FOUND`,
`409 BOOKING_ALREADY_CANCELLED`, `409 EVENT_STARTED`, `503 SERVICE_UNAVAILABLE`.

> Cancelling a booking for a soft-deleted event is allowed before its start time;
> it returns seats to a hidden event and preserves the contract.

---

## 5. Health

### `GET /api/health`

Public. No auth.

`db` is `up`/`down` when a database probe is wired, or `skipped` when the app is
constructed without a database dependency (for example isolated unit tests).

**Response `200`**

```json
{
  "status": "ok",
  "db": "up",
  "uptime": 1234.5,
  "version": "1.0.0",
  "timestamp": "2026-12-11T10:15:00.000Z"
}
```

**Response `503`**

```json
{
  "status": "degraded",
  "db": "down",
  "timestamp": "2026-12-11T10:15:00.000Z"
}
```

---

## 6. Validation summary

| Input                  | Rule                                     | Error                                                                  |
| ---------------------- | ---------------------------------------- | ---------------------------------------------------------------------- |
| `name` (user)          | 1–120 chars                              | `VALIDATION_ERROR`                                                     |
| `email`                | valid, ≤ 254, lowercase                  | `VALIDATION_ERROR`                                                     |
| `password`             | 8–72 bytes                               | `VALIDATION_ERROR`                                                     |
| `tickets`              | integer 1–1,000,000 and ≤ seatsAvailable | `INVALID_TICKETS` / `TICKETS_EXCEED_AVAILABILITY` / `VALIDATION_ERROR` |
| `seats` (add)          | integer 1–1,000,000                      | `INVALID_SEATS` (< 1) / `VALIDATION_ERROR` (> max or non-integer)      |
| event `code`           | 1–50, `[A-Z0-9_-]`, unique               | `VALIDATION_ERROR` / `EVENT_CODE_TAKEN`                                |
| event `name` / `venue` | 1–160 chars                              | `VALIDATION_ERROR`                                                     |
| `category`             | 1–50 chars                               | `VALIDATION_ERROR`                                                     |
| `startsAt`             | ISO-8601, valid                          | `VALIDATION_ERROR`                                                     |
| `price`                | integer 0–10,000,000                     | `VALIDATION_ERROR`                                                     |
| `seatsAvailable`       | integer 0–1,000,000                      | `VALIDATION_ERROR`                                                     |
| `page`                 | integer ≥ 1                              | `VALIDATION_ERROR`                                                     |
| `limit`                | integer 1–100                            | `VALIDATION_ERROR`                                                     |
| `from`/`to`            | valid range, `from <= to`                | `INVALID_RANGE`                                                        |
| `minPrice`/`maxPrice`  | integers ≥ 0, `min <= max`               | `INVALID_RANGE`                                                        |
| body size              | ≤ 100 kb                                 | `PAYLOAD_TOO_LARGE`                                                    |
| rate limit             | auth: 10/15 min/IP; global: 100/min/IP   | `RATE_LIMITED`                                                         |

---

## 7. Error code catalogue

| Code                          | Status | Meaning                                                                           |
| ----------------------------- | ------ | --------------------------------------------------------------------------------- |
| `VALIDATION_ERROR`            | 400    | Request failed schema validation                                                  |
| `INVALID_RANGE`               | 400    | Inverted date/price range, or a booking total outside the supported integer range |
| `INVALID_TICKETS`             | 400    | Ticket count is not an integer ≥ 1                                                |
| `INVALID_SEATS`               | 400    | Seat increment is not an integer ≥ 1                                              |
| `UNAUTHENTICATED`             | 401    | No token/cookie                                                                   |
| `INVALID_TOKEN`               | 401    | Bad signature, malformed, or expired                                              |
| `INVALID_CREDENTIALS`         | 401    | Email/password mismatch (generic)                                                 |
| `FORBIDDEN`                   | 403    | Role, ownership, or CSRF origin failure                                           |
| `EVENT_NOT_FOUND`             | 404    | Unknown/deleted event                                                             |
| `BOOKING_NOT_FOUND`           | 404    | Unknown booking                                                                   |
| `EVENT_CODE_TAKEN`            | 409    | Duplicate event code                                                              |
| `EMAIL_TAKEN`                 | 409    | Duplicate registration                                                            |
| `EVENT_STARTED`               | 409    | Event already started                                                             |
| `SOLD_OUT`                    | 409    | No seats available                                                                |
| `TICKETS_EXCEED_AVAILABILITY` | 409    | Requested more than available                                                     |
| `BOOKING_ALREADY_CANCELLED`   | 409    | Double cancellation                                                               |
| `PAYLOAD_TOO_LARGE`           | 413    | Body exceeded 100 kb                                                              |
| `RATE_LIMITED`                | 429    | Too many requests                                                                 |
| `INTERNAL_ERROR`              | 500    | Unexpected failure (generic message)                                              |
| `SERVICE_UNAVAILABLE`         | 503    | Database/transaction timeout                                                      |

---

## 8. Pagination

- `page` starts at 1; `limit` defaults to 20 and is capped at 100.
- Response headers:
  - `X-Total-Count: 42`
  - `X-Page: 1`
  - `X-Limit: 20`
- A page beyond the last returns `200` with `[]`.
- The client computes total pages as `Math.max(1, Math.ceil(total / limit))`.

---

## 9. CORS and cookies

- Development: allow `http://localhost:5173` with credentials.
- Production: the SPA and API share an origin via rewrite; CORS is not needed for
  the browser. Direct API clients may be allowed via `CORS_ORIGIN`.
- Cookie attributes: `HttpOnly`, `SameSite=Lax`, `Secure` in production, `Path=/`.
- Cookie-authenticated `POST`/`PUT`/`DELETE` requests validate `Origin` against the
  allow-list; mismatches return `403 FORBIDDEN`. A cookie-authenticated unsafe
  request with no `Origin` header is also rejected.
- Bearer-authenticated requests are not CSRF-prone and skip the origin check.
