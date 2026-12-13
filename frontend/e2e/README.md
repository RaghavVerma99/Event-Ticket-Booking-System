# E2E tests (Playwright)

Playwright specs for critical user journeys:

- `booking.spec.ts` — register/login, browse/search, booking dialog with live total, cancel, sold-out
- `admin.spec.ts` — admin CRUD + attendee blocked from `/admin`
- `validation.mobile.spec.ts` — validation, invalid-login server error, mobile smoke
- `accessibility.spec.ts` — axe serious/critical smoke for public/auth/admin pages

Run locally (requires PostgreSQL + Playwright browsers):

```bash
cd frontend
npx playwright install chromium
E2E_DATABASE_URL=postgresql://postgres@127.0.0.1:55432/event_booking_e2e \
E2E_DIRECT_DATABASE_URL=postgresql://postgres@127.0.0.1:55432/event_booking_e2e \
npm run test:e2e -- --project=chromium
```

The Playwright `webServer` starts:

- backend: `prisma migrate deploy` + `npm run db:reset:e2e` + `npm run dev`
- frontend: `vite dev` (pointed at the E2E API)

`db:reset:e2e` (`backend/scripts/reset-e2e.ts`) clears and reseeds deterministic
E2E data (admin/demo user/fixed events).

CI runs Chromium in `.github/workflows/ci.yml` (`e2e` job). Firefox/mobile can be
run locally when browser dependencies are installed.
