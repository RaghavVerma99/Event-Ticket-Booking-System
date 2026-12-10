-- Domain integrity backstops (business rules are also enforced in services)

ALTER TABLE "users"
  ADD CONSTRAINT "users_email_lowercase" CHECK ("email" = lower("email")),
  ADD CONSTRAINT "users_name_not_blank" CHECK (length(btrim("name")) > 0);

ALTER TABLE "events"
  ADD CONSTRAINT "events_code_uppercase" CHECK ("code" = upper("code")),
  ADD CONSTRAINT "events_code_not_blank" CHECK (length(btrim("code")) > 0),
  ADD CONSTRAINT "events_name_not_blank" CHECK (length(btrim("name")) > 0),
  ADD CONSTRAINT "events_venue_not_blank" CHECK (length(btrim("venue")) > 0),
  ADD CONSTRAINT "events_category_not_blank" CHECK (length(btrim("category")) > 0),
  ADD CONSTRAINT "events_price_non_negative" CHECK ("price" >= 0),
  ADD CONSTRAINT "events_seats_non_negative" CHECK ("seatsAvailable" >= 0);

ALTER TABLE "bookings"
  ADD CONSTRAINT "bookings_tickets_positive" CHECK ("tickets" >= 1),
  ADD CONSTRAINT "bookings_unit_price_non_negative" CHECK ("unitPrice" >= 0),
  ADD CONSTRAINT "bookings_total_matches" CHECK ("totalPrice" = "unitPrice" * "tickets"),
  ADD CONSTRAINT "bookings_cancel_consistency" CHECK (
    ("status" = 'CONFIRMED' AND "cancelledAt" IS NULL) OR
    ("status" = 'CANCELLED' AND "cancelledAt" IS NOT NULL)
  );
