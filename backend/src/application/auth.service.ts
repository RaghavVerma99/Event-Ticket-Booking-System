import { ConflictError, UnauthorizedError } from "../domain/errors.js";
import type {
  PasswordHasher,
  PublicUser,
  TokenService,
  UserRecord,
  UserRepository,
} from "./ports.js";

type RegisterInput = { name: string; email: string; password: string };
type LoginInput = { email: string; password: string };

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function toPublicUser(user: UserRecord): PublicUser {
  const { passwordHash: _passwordHash, ...rest } = user;
  return rest;
}

export class AuthService {
  constructor(
    private readonly users: UserRepository,
    private readonly hasher: PasswordHasher,
    private readonly tokens: TokenService,
  ) {}

  async register(input: RegisterInput): Promise<{ user: PublicUser; token: string }> {
    const name = input.name.trim();
    const email = normalizeEmail(input.email);

    const existing = await this.users.findByEmail(email);
    if (existing) {
      throw new ConflictError("EMAIL_TAKEN", "An account with this email already exists.");
    }

    const passwordHash = await this.hasher.hash(input.password);
    const user = await this.users.create({
      name,
      email,
      passwordHash,
      role: "USER",
    });

    const token = await this.tokens.sign({ sub: user.id, role: user.role, email: user.email });
    return { user: toPublicUser(user), token };
  }

  async login(input: LoginInput): Promise<{ user: PublicUser; token: string }> {
    const email = normalizeEmail(input.email);
    const user = await this.users.findByEmail(email);

    // Avoid user enumeration by using the same error and a dummy verify.
    // Cost-12 hash matches the default BCRYPT_ROUNDS to reduce timing side-channel.
    const dummyHash = "$2b$12$O3xGLg7ytfBANNE0FHou1uHUBZYoe2LdK/d4o07KBbDL.CmhE4hvq"; // bcrypt hash of "dummy-password"
    const hashToCheck = user?.passwordHash ?? dummyHash;
    const valid = await this.hasher.verify(input.password, hashToCheck);
    if (!user || !valid) {
      throw new UnauthorizedError("INVALID_CREDENTIALS", "Invalid email or password.");
    }

    const token = await this.tokens.sign({ sub: user.id, role: user.role, email: user.email });
    return { user: toPublicUser(user), token };
  }
}
