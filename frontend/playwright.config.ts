import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.E2E_BASE_URL ?? "http://127.0.0.1:4173";
const apiURL = process.env.E2E_API_URL ?? "http://127.0.0.1:3100";
const dbURL =
  process.env.E2E_DATABASE_URL ??
  process.env.DATABASE_URL ??
  "postgresql://postgres@127.0.0.1:55432/event_booking_e2e";
const directDbURL = process.env.E2E_DIRECT_DATABASE_URL ?? process.env.DIRECT_DATABASE_URL ?? dbURL;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
    { name: "mobile", use: { ...devices["Pixel 5"] }, testMatch: /.*mobile\.spec\.ts/ },
  ],
  webServer: [
    {
      command: `sh -lc 'cd ../backend && DATABASE_URL="${dbURL}" DIRECT_DATABASE_URL="${directDbURL}" TEST_DATABASE_URL="${dbURL}" JWT_SECRET="${process.env.JWT_SECRET ?? "test-secret-at-least-32-characters-long"}" CORS_ORIGIN="${baseURL}" NODE_ENV=test PORT=3100 ADMIN_EMAIL="${process.env.ADMIN_EMAIL ?? "admin@example.com"}" ADMIN_PASSWORD="${process.env.ADMIN_PASSWORD ?? "ChangeMe123!"}" DEMO_USER_EMAIL="${process.env.DEMO_USER_EMAIL ?? "user@example.com"}" DEMO_USER_PASSWORD="${process.env.DEMO_USER_PASSWORD ?? "Password123!"}" BCRYPT_ROUNDS="${process.env.BCRYPT_ROUNDS ?? "4"}" npm run db:deploy && DATABASE_URL="${dbURL}" DIRECT_DATABASE_URL="${directDbURL}" JWT_SECRET="${process.env.JWT_SECRET ?? "test-secret-at-least-32-characters-long"}" CORS_ORIGIN="${baseURL}" NODE_ENV=test PORT=3100 ADMIN_EMAIL="${process.env.ADMIN_EMAIL ?? "admin@example.com"}" ADMIN_PASSWORD="${process.env.ADMIN_PASSWORD ?? "ChangeMe123!"}" DEMO_USER_EMAIL="${process.env.DEMO_USER_EMAIL ?? "user@example.com"}" DEMO_USER_PASSWORD="${process.env.DEMO_USER_PASSWORD ?? "Password123!"}" BCRYPT_ROUNDS="${process.env.BCRYPT_ROUNDS ?? "4"}" npm run db:reset:e2e && DATABASE_URL="${dbURL}" DIRECT_DATABASE_URL="${directDbURL}" JWT_SECRET="${process.env.JWT_SECRET ?? "test-secret-at-least-32-characters-long"}" CORS_ORIGIN="${baseURL}" NODE_ENV=test PORT=3100 npm run dev'`,
      url: `${apiURL}/api/health`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      command: `npm run dev -- --host 127.0.0.1 --port 4173`,
      url: baseURL,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: {
        VITE_API_URL: apiURL,
      },
    },
  ],
});
