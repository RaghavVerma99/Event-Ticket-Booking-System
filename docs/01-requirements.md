# 01 — Requirements and Acceptance Criteria

This document turns the assessment into testable requirements. Every user story
has acceptance criteria; every business rule has an ID that is referenced by the
test matrix in [`07-testing-strategy.md`](07-testing-strategy.md).

---

## 1. Personas

| Persona                    | Goals                                                                      | Pain points                                                                     |
| -------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| **Attendee**               | Discover events, book the right number of tickets quickly, manage bookings | Sold-out events, unclear errors, not knowing whether a booking can be cancelled |
| **Admin**                  | Keep the catalogue accurate, add capacity, remove obsolete events          | Duplicate codes, accidental deletion, no visibility of capacity                 |
| **Reviewer / interviewer** | Verify engineering quality, TDD discipline, AI transparency                | Unclear code, missing tests, unverifiable claims                                |

---

## 2. User stories

### Authentication

| ID    | Story                                                                              | Priority |
| ----- | ---------------------------------------------------------------------------------- | -------- |
| US-01 | As a visitor, I can register with name, email, and password so I can book tickets. | Must     |
| US-02 | As a registered user, I can log in and receive an authenticated session.           | Must     |
| US-03 | As a logged-in user, I can log out and see my profile.                             | Should   |

### Events

| ID    | Story                                                                    | Priority |
| ----- | ------------------------------------------------------------------------ | -------- |
| US-04 | As a visitor, I can browse upcoming events and search/filter them.       | Must     |
| US-05 | As an admin, I can create an event with a unique code and capacity.      | Must     |
| US-06 | As an admin, I can update an event's details.                            | Must     |
| US-07 | As an admin, I can delete an event that is no longer offered.            | Must     |
| US-08 | As a visitor, I can open an event's detail.                              | Should   |
| US-09 | As a visitor, I can see whether an event is sold out or already started. | Must     |

### Bookings

| ID    | Story                                                                        | Priority |
| ----- | ---------------------------------------------------------------------------- | -------- |
| US-10 | As a logged-in attendee, I can book 1..N tickets for an upcoming event.      | Must     |
| US-11 | As a logged-in attendee, I can view my bookings with their status and total. | Must     |
| US-12 | As an admin, I can add seats to an event.                                    | Must     |
| US-13 | As the owner of a booking, I can cancel it before the event starts.          | Must     |
| US-14 | As an attendee, I cannot cancel someone else's booking or cancel twice.      | Must     |

### Frontend experience

| ID    | Story                                                                          | Priority |
| ----- | ------------------------------------------------------------------------------ | -------- |
| US-15 | As a user, I can register and log in through accessible forms.                 | Must     |
| US-16 | As a user, I can browse a responsive event dashboard.                          | Must     |
| US-17 | As a user, I can filter events and clear filters easily.                       | Must     |
| US-18 | As a user, I can choose a ticket quantity in a booking dialog with live total. | Must     |
| US-19 | As a user, I can see loading, empty, error, and success states.                | Must     |
| US-20 | As an admin, I can manage events and add seats from the UI.                    | Must     |
| US-21 | As a user, I can use the app with a keyboard and a screen reader.              | Should   |

### Engineering / process

| ID    | Story                                                                 | Priority |
| ----- | --------------------------------------------------------------------- | -------- |
| US-22 | As a reviewer, I can see tests precede implementation in Git history. | Must     |
| US-23 | As a reviewer, I can run the full suite and reproduce coverage.       | Must     |
| US-24 | As a reviewer, I can verify AI usage and read complete session logs.  | Must     |
| US-25 | As a reviewer, I can open a live deployment and exercise the flow.    | Should   |

---

## 3. Acceptance criteria (Gherkin)

### US-01 — Registration

```gherkin
Feature: User registration

  Scenario: Successful registration
    Given no account exists for "asha@example.com"
    When I POST /api/auth/register with name "Asha", email "asha@example.com", password "Password123!"
    Then the response status is 201
    And the response body contains a user with role "USER"
    And the response body does not contain a password hash
    And an authentication cookie is set

  Scenario: Duplicate email
    Given an account exists for "asha@example.com"
    When I register again with "asha@example.com"
    Then the response status is 409
    And the error code is "EMAIL_TAKEN"
    And no second account is created

  Scenario: Invalid payload
    When I register with an invalid email and a 3-character password
    Then the response status is 400
    And the error code is "VALIDATION_ERROR"
    And the details identify both invalid fields

  Scenario: Role escalation attempt
    When I register with "role": "ADMIN"
    Then the created user still has role "USER"
```

### US-02 — Login

```gherkin
Feature: Login

  Scenario: Valid credentials
    Given an account exists for "asha@example.com" with password "Password123!"
    When I log in with those credentials
    Then the response status is 200
    And the response body contains a token and the public user
    And the token is accepted as a Bearer token
    And the auth cookie is httpOnly

  Scenario: Wrong password
    When I log in with the wrong password
    Then the response status is 401
    And the error code is "INVALID_CREDENTIALS"
    And the message does not reveal whether the email exists

  Scenario: Protected route without a token
    When I GET /api/bookings/me without a token or cookie
    Then the response status is 401
    And the error code is "UNAUTHENTICATED"
```

### US-04 — Browse and search

```gherkin
Feature: Event discovery

  Scenario: Upcoming events only
    Given events exist in the past and in the future
    When I GET /api/events
    Then only future, non-deleted events are returned
    And results are ordered by start time ascending
    And pagination headers describe the page

  Scenario: Combined filters
    Given events across categories, venues, dates, and prices
    When I GET /api/events/search?q=summit&category=conference&from=2027-01-01&to=2027-12-31&minPrice=500&maxPrice=2000
    Then every result matches all supplied filters
    And no result outside the date or price range is returned

  Scenario: Case-insensitive text search
    When I search for "SUMMIT"
    Then events containing "summit" in name, venue, or category are returned

  Scenario: Empty result
    When no event matches
    Then the response status is 200
    And the body is an empty array
```

### US-05/US-06 — Create and update events

```gherkin
Feature: Event administration

  Scenario: Admin creates a valid event
    Given I am authenticated as an admin
    When I POST /api/events with a unique code and valid fields
    Then the response status is 201
    And the event has a UUID and the supplied seats as seatsAvailable

  Scenario: Non-admin cannot create
    Given I am authenticated as an attendee
    When I POST /api/events
    Then the response status is 403
    And the error code is "FORBIDDEN"

  Scenario: Duplicate event code on create
    Given an event exists with code "SUMMIT-2027"
    When I create another event with code "summit-2027"
    Then the response status is 409
    And the error code is "EVENT_CODE_TAKEN"

  Scenario: Duplicate event code on update
    Given events "A" and "B" exist
    When I update "A" to use "B"'s code
    Then the response status is 409
    And event "A" is unchanged

  Scenario: Updating an event with its own code
    When I update event "A" without changing its code
    Then the update succeeds

  Scenario: Validation
    When I create an event with a blank name, negative price, or negative seats
    Then the response status is 400
    And no event is persisted
```

### US-07 — Delete event

```gherkin
Feature: Event deletion

  Scenario: Admin soft-deletes an event
    Given an event with no restriction on deletion
    When the admin sends DELETE /api/events/:id
    Then the response status is 204
    And the event no longer appears in the catalogue or search
    And existing bookings retain a readable event reference

  Scenario: Non-admin cannot delete
    When an attendee sends DELETE /api/events/:id
    Then the response status is 403
```

### US-10 — Book tickets

```gherkin
Feature: Ticket booking

  Scenario: Successful booking
    Given an upcoming event with 10 seats at INR 500
    And I am logged in
    When I book 2 tickets
    Then the response status is 201
    And the booking has 2 tickets, unitPrice 500, totalPrice 1000, status "CONFIRMED"
    And the booking records the user, event, and bookedAt
    And the event now has 8 seats available

  Scenario Outline: Invalid ticket counts
    When I book "<tickets>" tickets
    Then the response status is 400
    And the error code is "INVALID_TICKETS"
    And seats available are unchanged

    Examples:
      | tickets |
      | 0       |
      | -1      |
      | 1.5     |
      | "two"   |
      | null    |

  Scenario: Exceeding availability
    Given an event with 3 seats
    When I book 4 tickets
    Then the response status is 409
    And the error code is "TICKETS_EXCEED_AVAILABILITY"
    And seats available are unchanged

  Scenario: Past event
    Given an event whose start time has passed
    When I book 1 ticket
    Then the response status is 409
    And the error code is "EVENT_STARTED"
    And no booking is created

  Scenario: Unauthenticated booking
    When I book without a token
    Then the response status is 401

  Scenario: Sold-out event
    Given an event with 0 seats
    When I book 1 ticket
    Then the response status is 409
    And the error code is "SOLD_OUT"

  Scenario: Price snapshot
    Given I booked 2 tickets at INR 500
    When the admin changes the price to INR 800
    Then my booking still has unitPrice 500 and totalPrice 1000
```

### US-11 — My bookings

```gherkin
Feature: Booking history

  Scenario: Only my bookings
    Given user A and user B have bookings
    When A calls GET /api/bookings/me
    Then only A's bookings are returned
    And each booking includes event summary, tickets, total, status, and bookedAt

  Scenario: Empty history
    When a new user calls GET /api/bookings/me
    Then the response is 200 with an empty array
```

### US-12 — Add seats

```gherkin
Feature: Capacity management

  Scenario: Admin adds seats
    Given an event has 10 seats
    When an admin adds 50 seats
    Then the response status is 200
    And seatsAvailable is 60

  Scenario: Invalid seat count
    When an admin adds 0 or -5 seats
    Then the response status is 400
    And seatsAvailable is unchanged

  Scenario: Non-admin adds seats
    When an attendee adds seats
    Then the response status is 403
```

### US-13/US-14 — Cancel booking

```gherkin
Feature: Cancellation

  Scenario: Owner cancels before start
    Given I have a confirmed booking for 2 tickets on an upcoming event
    When I cancel it
    Then the response status is 200
    And the booking status is "CANCELLED"
    And cancelledAt is set
    And seats available increase by 2

  Scenario: Non-owner cannot cancel
    Given user B owns the booking
    When user A tries to cancel it
    Then the response status is 403
    And the booking remains confirmed

  Scenario: Cancellation after start
    Given the event has started
    When the owner cancels
    Then the response status is 409
    And the error code is "EVENT_STARTED"
    And seats are unchanged

  Scenario: Double cancellation
    Given I already cancelled my booking
    When I cancel it again
    Then the response status is 409
    And the error code is "BOOKING_ALREADY_CANCELLED"
    And seats are unchanged

  Scenario: Unknown booking
    When I cancel a non-existent booking ID
    Then the response status is 404
```

### US-15–US-21 — Frontend

```gherkin
Feature: SPA experience

  Scenario: Registration and login
    Given I am on /register
    When I submit valid details
    Then I am authenticated and redirected to the events page

  Scenario: Sold-out or started event
    Given an event is sold out or already started
    Then its Book button is disabled with an explanatory label

  Scenario: Booking dialog
    When I open the booking dialog
    Then the quantity is at least 1 and at most the seats available
    And the total updates as I change the quantity
    And server errors are shown inline without losing my input

  Scenario: My bookings
    Then I see status badges and a Cancel button only for cancellable bookings

  Scenario: Admin area
    Given I am an admin
    Then I can create, edit, delete, and add seats from the UI
    And attendees cannot reach the admin routes

  Scenario: Accessibility
    Then every input has a label
    And the flow is keyboard-operable
    And focus is visible
    And the layout works at 375px and 1440px widths
```

---

## 4. Business rules (normative)

| ID    | Rule                                                                     | Enforcement layer                             |
| ----- | ------------------------------------------------------------------------ | --------------------------------------------- |
| BR-01 | Event code unique, case-insensitive, normalised uppercase                | Zod normaliser + service check + DB unique    |
| BR-02 | Tickets must be an integer ≥ 1                                           | Zod (coerce-free integer) + domain            |
| BR-03 | Tickets ≤ seatsAvailable                                                 | Domain + atomic conditional update + DB check |
| BR-04 | Cannot book when `startsAt <= now()`                                     | Domain + transaction condition                |
| BR-05 | Booking stores user, event, tickets, unit price, total, bookedAt, status | Schema + domain                               |
| BR-06 | Total = unit price at booking time × tickets                             | Domain + DB check                             |
| BR-07 | Only the booking owner can cancel                                        | Service ownership check + 403                 |
| BR-08 | Only before event start                                                  | Domain + transaction                          |
| BR-09 | Cancellation returns seats                                               | Transaction                                   |
| BR-10 | A booking cannot be cancelled twice                                      | Status check + guarded status transition      |
| BR-11 | Add-seats is a positive integer, admin-only                              | Zod + RBAC                                    |
| BR-12 | Registration always creates `USER`                                       | Service ignores client role                   |
| BR-13 | Event mutations and add-seats are admin-only                             | RBAC middleware                               |
| BR-14 | Booking/list-my-bookings/cancel require authentication                   | Auth middleware                               |
| BR-15 | Deleted events are hidden and not bookable                               | `deletedAt` filters                           |
| BR-16 | Update code uniqueness excludes the event itself                         | Service + DB                                  |
| BR-17 | Price is a non-negative integer                                          | Zod + DB check                                |
| BR-18 | seatsAvailable is a non-negative integer                                 | DB check + transaction                        |
| BR-19 | Required event fields cannot be blank                                    | Zod                                           |
| BR-20 | Seat decrement + booking insert are atomic                               | Transaction + atomic conditional update       |
| BR-21 | Public registration cannot create an admin                               | Service allow-list                            |
| BR-22 | A booking's price snapshot is immutable                                  | No update path for bookings                   |

---

## 5. Non-functional requirements

| ID     | Requirement     | Target / verification                                                                                                                                    |
| ------ | --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| NFR-01 | Security        | helmet, CORS allow-list, rate-limited auth, bcrypt cost ≥ 12, JWT 60 min, httpOnly+Secure+SameSite cookie, Zod validation, IDOR tests, no secrets in Git |
| NFR-02 | Performance     | p95 < 200 ms for list/search and < 300 ms for booking at demo scale; indexed queries; no N+1                                                             |
| NFR-03 | Reliability     | DB transaction integrity; graceful shutdown; `/api/health` checks DB; no unhandled rejections                                                            |
| NFR-04 | Accessibility   | WCAG 2.1 AA intent: labels, focus, contrast, keyboard, semantic landmarks, live regions for errors                                                       |
| NFR-05 | Responsiveness  | Usable at 375 px, 768 px, 1024 px, 1440 px                                                                                                               |
| NFR-06 | Maintainability | SOLID, dependency rule, no business logic in controllers, lint/type clean, ADRs for decisions                                                            |
| NFR-07 | Testability     | Domain unit tests without DB; integration tests with real Postgres; deterministic seeds                                                                  |
| NFR-08 | Observability   | Structured JSON logs, request ID, redaction of secrets, error codes                                                                                      |
| NFR-09 | Portability     | Node 24, Docker Compose, 12-factor env vars, single command setup                                                                                        |
| NFR-10 | Compliance      | AI co-author trailers, verbatim `prompts/`, no copied code, screenshots, test report                                                                     |

---

## 6. Edge-case catalogue

| Area         | Cases to cover                                                                                                                                                                                                       |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Auth         | Duplicate email with different case; whitespace; weak password; 72-byte password limit; malformed JWT; expired JWT; wrong role; deleted user; logout idempotency                                                     |
| Events       | Duplicate code differing by case; update to own code; blank fields; negative/zero price; negative/zero seats; fractional seats; invalid date; past date creation; soft-deleted event; unknown ID; malformed UUID     |
| Search       | No filters; only `q`; each filter alone; all filters; inverted date range; inverted price range; negative price filter; page beyond last; limit > max; case-insensitive match; special characters (`%`, `_`) escaped |
| Booking      | 0/negative/fractional/string/null tickets; tickets = available; tickets > available; sold out; past event; deleted event; unknown event; unauthenticated; concurrent requests                                        |
| Cancellation | Owner; non-owner; admin non-owner; started event; already cancelled; unknown booking; malformed ID; concurrent double-cancel                                                                                         |
| Admin        | Non-admin create/update/delete/add-seats; admin token expired; role tampering in JWT payload                                                                                                                         |
| UI           | Loading; empty; API error; network error; sold out; started; long names; mobile; keyboard only; expired session                                                                                                      |

---

## 7. Explicitly out of scope

Payments/refunds, seat selection maps, waiting lists, promo codes, multi-currency,
email/SMS notifications, social login, email verification, password reset, user
profile editing, event images/uploads, reviews/ratings, analytics dashboards,
multi-tenancy, microservices, Kubernetes.

---

## 8. Definition of Done

A feature is done only when:

- [ ] Acceptance criteria are implemented.
- [ ] A failing test was committed before the implementation.
- [ ] Unit and/or integration tests cover the happy path and failure modes.
- [ ] Validation errors are clear and machine-readable.
- [ ] Authorization is enforced server-side (not only in the UI).
- [ ] The UI handles loading, empty, error, and success states.
- [ ] Accessibility basics hold (labels, focus, keyboard).
- [ ] Lint, typecheck, and the full suite pass locally and in CI.
- [ ] Documentation/API contract is updated if behaviour changed.
- [ ] Commit message is conventional and includes the AI co-author trailer.
