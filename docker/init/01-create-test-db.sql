-- Runs only when the PostgreSQL data volume is first created.
-- Recreate with: docker compose down -v && docker compose up -d db

CREATE DATABASE event_booking_test OWNER postgres;

-- Optional: enable trigram indexes for substring search in development.
-- The MVP does not require this extension; it is a documented scale upgrade.
\connect event_booking
CREATE EXTENSION IF NOT EXISTS pg_trgm;

\connect event_booking_test
CREATE EXTENSION IF NOT EXISTS pg_trgm;
