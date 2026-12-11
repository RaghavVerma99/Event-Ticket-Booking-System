import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client.js";
import { createApp } from "../../src/app.js";
import { PrismaUserRepository } from "../../src/infrastructure/repositories/prisma-user.repository.js";
import { BcryptHasher } from "../../src/infrastructure/security/bcrypt.hasher.js";
import { JoseTokenService } from "../../src/infrastructure/security/jose.token-service.js";

const databaseUrl = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL;
const canRun = Boolean(databaseUrl);

describe.runIf(canRun)("Auth DB integration", () => {
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl! }) });
  const app = createApp({
    userRepository: new PrismaUserRepository(prisma),
    passwordHasher: new BcryptHasher(4),
    tokenService: new JoseTokenService("test-secret-at-least-32-characters-long", "60m"),
  });

  beforeAll(async () => {
    await prisma.$connect();
  });

  beforeEach(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("registers, logs in, and returns /me", async () => {
    const register = await request(app)
      .post("/api/auth/register")
      .send({ name: "Asha Rao", email: "ASHA@example.com", password: "Password123!" });

    expect(register.status).toBe(201);
    expect(register.body.user).toMatchObject({ email: "asha@example.com", role: "USER" });
    expect(register.body.user.passwordHash).toBeUndefined();

    const login = await request(app)
      .post("/api/auth/login")
      .send({ email: "asha@example.com", password: "Password123!" });

    expect(login.status).toBe(200);
    expect(login.headers["set-cookie"]?.[0]).toContain("access_token=");

    const me = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${login.body.token}`);

    expect(me.status).toBe(200);
    expect(me.body.email).toBe("asha@example.com");
  });

  it("enforces unique email and generic invalid credentials", async () => {
    await request(app)
      .post("/api/auth/register")
      .send({ name: "Asha", email: "asha@example.com", password: "Password123!" });

    const dup = await request(app)
      .post("/api/auth/register")
      .send({ name: "Asha2", email: "ASHA@example.com", password: "Password123!" });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe("EMAIL_TAKEN");

    const bad = await request(app)
      .post("/api/auth/login")
      .send({ email: "asha@example.com", password: "wrong-password" });
    expect(bad.status).toBe(401);
    expect(bad.body.error.code).toBe("INVALID_CREDENTIALS");
  });
});
