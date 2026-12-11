import dotenv from "dotenv";
import { defineConfig } from "prisma/config";

// Support both a repository-root .env and a backend-local .env. Later files win.
dotenv.config({ path: ["../.env", ".env"], quiet: true });

const url =
  process.env.DIRECT_DATABASE_URL ??
  process.env.DATABASE_URL ??
  "postgresql://postgres:postgres@localhost:5432/event_booking";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url,
  },
});
