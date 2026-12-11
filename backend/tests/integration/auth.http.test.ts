import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import type {
  PasswordHasher,
  TokenPayload,
  TokenService,
  UserRecord,
  UserRepository,
} from "../../src/application/ports.js";

class InMemoryUserRepo implements UserRepository {
  items: UserRecord[] = [];
  async findByEmail(email: string) {
    return this.items.find((u) => u.email === email) ?? null;
  }
  async findById(id: string) {
    return this.items.find((u) => u.id === id) ?? null;
  }
  async create(input: Omit<UserRecord, "id" | "createdAt" | "updatedAt">) {
    const now = new Date("2026-12-11T00:00:00.000Z");
    const user: UserRecord = {
      id: `user-${this.items.length + 1}`,
      createdAt: now,
      updatedAt: now,
      ...input,
    };
    this.items.push(user);
    return user;
  }
}

class FakeHasher implements PasswordHasher {
  async hash(password: string) {
    return `hashed:${password}`;
  }
  async verify(password: string, hash: string) {
    return hash === `hashed:${password}`;
  }
}

class FakeTokens implements TokenService {
  async sign(payload: TokenPayload) {
    return `token:${payload.sub}:${payload.role}`;
  }
  async verify(token: string): Promise<TokenPayload> {
    const m = token.match(/^token:(.+):(USER|ADMIN)$/);
    if (!m) throw new Error("bad token");
    return { sub: m[1], role: m[2] as "USER" | "ADMIN", email: "asha@example.com" };
  }
}

function makeApp() {
  const repo = new InMemoryUserRepo();
  const app = createApp({
    userRepository: repo,
    passwordHasher: new FakeHasher(),
    tokenService: new FakeTokens(),
  });
  return { app, repo };
}

describe("Auth HTTP", () => {
  it("registers, sets cookie, and returns public user", async () => {
    const { app } = makeApp();
    const res = await request(app)
      .post("/api/auth/register")
      .send({ name: "Asha Rao", email: "ASHA@example.com", password: "Password123!" });

    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({
      name: "Asha Rao",
      email: "asha@example.com",
      role: "USER",
    });
    expect(res.body.user).not.toHaveProperty("passwordHash");
    expect(res.body.token).toContain("token:");
    expect(res.headers["set-cookie"]?.[0]).toContain("access_token=");
  });

  it("rejects duplicate email", async () => {
    const { app } = makeApp();
    await request(app)
      .post("/api/auth/register")
      .send({ name: "Asha", email: "asha@example.com", password: "Password123!" });
    const res = await request(app)
      .post("/api/auth/register")
      .send({ name: "Asha2", email: "asha@example.com", password: "Password123!" });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("EMAIL_TAKEN");
  });

  it("rejects a password longer than bcrypt's 72-byte limit", async () => {
    const { app } = makeApp();
    const res = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Asha",
        email: "long@example.com",
        password: "é".repeat(40), // 80 UTF-8 bytes, 40 code units
      });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("logs in and returns current user via bearer token", async () => {
    const { app } = makeApp();
    await request(app)
      .post("/api/auth/register")
      .send({ name: "Asha", email: "asha@example.com", password: "Password123!" });
    const login = await request(app)
      .post("/api/auth/login")
      .send({ email: "asha@example.com", password: "Password123!" });

    expect(login.status).toBe(200);
    const me = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${login.body.token}`);
    expect(me.status).toBe(200);
    expect(me.body).toMatchObject({ email: "asha@example.com", role: "USER" });
  });

  it("rejects invalid login", async () => {
    const { app } = makeApp();
    await request(app)
      .post("/api/auth/register")
      .send({ name: "Asha", email: "asha@example.com", password: "Password123!" });
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "asha@example.com", password: "wrongpass" });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("INVALID_CREDENTIALS");
  });

  it("requires auth for me", async () => {
    const { app } = makeApp();
    const res = await request(app).get("/api/auth/me");
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("logs out and clears cookie", async () => {
    const { app } = makeApp();
    await request(app)
      .post("/api/auth/register")
      .send({ name: "Asha", email: "asha@example.com", password: "Password123!" });
    const login = await request(app)
      .post("/api/auth/login")
      .send({ email: "asha@example.com", password: "Password123!" });

    const res = await request(app)
      .post("/api/auth/logout")
      .set("Authorization", `Bearer ${login.body.token}`);
    expect(res.status).toBe(204);
    expect(res.headers["set-cookie"]?.[0]).toContain("access_token=");
  });

  it("rejects invalid registration payload and ignores role escalation", async () => {
    const { app } = makeApp();
    const bad = await request(app)
      .post("/api/auth/register")
      .send({ name: "", email: "nope", password: "short" });
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe("VALIDATION_ERROR");

    const roleAttempt = await request(app)
      .post("/api/auth/register")
      .send({ name: "Asha", email: "asha@example.com", password: "Password123!", role: "ADMIN" });
    expect(roleAttempt.status).toBe(201);
    expect(roleAttempt.body.user.role).toBe("USER");
  });

  it("rejects malformed JSON", async () => {
    const { app } = makeApp();
    const res = await request(app)
      .post("/api/auth/register")
      .set("Content-Type", "application/json")
      .send("{bad");
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });
});
