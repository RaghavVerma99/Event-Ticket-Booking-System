import { describe, expect, it } from "vitest";
import { loadEnv } from "../../src/config/env.js";

const validProduction = {
  NODE_ENV: "production",
  DATABASE_URL: "postgresql://user:pass@localhost:5432/event_booking",
  JWT_SECRET: "a-production-secret-at-least-32-characters-long",
} as NodeJS.ProcessEnv;

describe("environment configuration", () => {
  it("requires an explicit JWT secret in production", () => {
    expect(() =>
      loadEnv({
        NODE_ENV: "production",
        DATABASE_URL: validProduction.DATABASE_URL,
      } as NodeJS.ProcessEnv),
    ).toThrow(/JWT_SECRET/);
  });

  it("requires DATABASE_URL in production", () => {
    expect(() =>
      loadEnv({
        NODE_ENV: "production",
        JWT_SECRET: validProduction.JWT_SECRET,
      } as NodeJS.ProcessEnv),
    ).toThrow(/DATABASE_URL/);
  });

  it("accepts a complete production configuration", () => {
    expect(loadEnv(validProduction)).toMatchObject({
      NODE_ENV: "production",
      DATABASE_URL: validProduction.DATABASE_URL,
    });
  });
});
