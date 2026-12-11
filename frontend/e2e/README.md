# E2E tests (Playwright)

Playwright specs for the critical user journeys (docs/07 §8):

- `booking.spec.ts` — register/login, browse/search, book, cancel
- `admin.spec.ts` — admin CRUD + attendee blocked from `/admin`
- `validation.mobile.spec.ts` — validation/sold-out/mobile smoke

Run locally (requires PostgreSQL + Playwright browsers):

```bash
cd frontend
npx playwright install chromium
E2E_DATABASE_URL=postgresql://postgres@127.0.0.1:55432/event_booking_e2e \
E2E_DIRECT_DATABASE_URL=postgresql://postgres@127.0.0.1:55432/event_booking_e2e \
npm run test:e2e -- --project=chromium
```

The Playwright `webServer` starts the backend (migrate + seed + dev) and the
frontend dev server. CI runs the same via `.github/workflows/ci.yml` (`e2e` job).
