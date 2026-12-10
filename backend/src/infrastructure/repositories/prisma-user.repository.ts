import type { PrismaClient } from "../../generated/prisma/client.js";
import type { Role, UserRecord, UserRepository } from "../../application/ports.js";

function mapUser(u: { id: string; name: string; email: string; passwordHash: string; role: "USER" | "ADMIN"; createdAt: Date; updatedAt: Date }): UserRecord {
  return { ...u, role: u.role as Role };
}

export class PrismaUserRepository implements UserRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findByEmail(email: string): Promise<UserRecord | null> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    return user ? mapUser(user) : null;
  }

  async findById(id: string): Promise<UserRecord | null> {
    const user = await this.prisma.user.findUnique({ where: { id } });
    return user ? mapUser(user) : null;
  }

  async create(input: Omit<UserRecord, "id" | "createdAt" | "updatedAt">): Promise<UserRecord> {
    const user = await this.prisma.user.create({ data: input });
    return mapUser(user);
  }
}
