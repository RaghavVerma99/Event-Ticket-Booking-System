import { describe, expect, it } from "vitest";
import { AuthService } from "../../src/application/auth.service.js";
import { ConflictError, UnauthorizedError } from "../../src/domain/errors.js";
import type {
  PasswordHasher,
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
  async sign(payload: { sub: string; role: "USER" | "ADMIN"; email: string }) {
    return `token:${payload.sub}:${payload.role}`;
  }
  async verify(_token: string) {
    return { sub: "user-1", role: "USER" as const, email: "a@example.com" };
  }
}

describe("AuthService", () => {
  it("registers a new user with normalized email and USER role", async () => {
    const repo = new InMemoryUserRepo();
    const service = new AuthService(repo, new FakeHasher(), new FakeTokens());

    const result = await service.register({
      name: " Asha Rao ",
      email: "ASHA@EXAMPLE.COM",
      password: "Password123!",
    });

    expect(result.user).toMatchObject({
      name: "Asha Rao",
      email: "asha@example.com",
      role: "USER",
    });
    expect(result.user).not.toHaveProperty("passwordHash");
    expect(result.token).toBe("token:user-1:USER");
    expect(repo.items[0].passwordHash).toBe("hashed:Password123!");
  });

  it("rejects duplicate email", async () => {
    const repo = new InMemoryUserRepo();
    const service = new AuthService(repo, new FakeHasher(), new FakeTokens());
    await service.register({ name: "Asha", email: "asha@example.com", password: "Password123!" });

    await expect(
      service.register({ name: "Asha 2", email: "ASHA@example.com", password: "Password123!" }),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("logs in with valid credentials", async () => {
    const repo = new InMemoryUserRepo();
    const service = new AuthService(repo, new FakeHasher(), new FakeTokens());
    await service.register({ name: "Asha", email: "asha@example.com", password: "Password123!" });

    const result = await service.login({ email: "asha@example.com", password: "Password123!" });

    expect(result.user.email).toBe("asha@example.com");
    expect(result.token).toContain("token:");
  });

  it("rejects invalid credentials without leaking existence", async () => {
    const repo = new InMemoryUserRepo();
    const service = new AuthService(repo, new FakeHasher(), new FakeTokens());
    await service.register({ name: "Asha", email: "asha@example.com", password: "Password123!" });

    await expect(
      service.login({ email: "asha@example.com", password: "wrongpass" }),
    ).rejects.toBeInstanceOf(UnauthorizedError);
    await expect(
      service.login({ email: "missing@example.com", password: "wrongpass" }),
    ).rejects.toBeInstanceOf(UnauthorizedError);
  });
});
