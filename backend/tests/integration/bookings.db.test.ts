import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client.js";
import { createApp } from "../../src/app.js";
import { PrismaUserRepository } from "../../src/infrastructure/repositories/prisma-user.repository.js";
import { PrismaEventRepository } from "../../src/infrastructure/repositories/prisma-event.repository.js";
import { PrismaBookingRepository } from "../../src/infrastructure/repositories/prisma-booking.repository.js";
import { BcryptHasher } from "../../src/infrastructure/security/bcrypt.hasher.js";
import { JoseTokenService } from "../../src/infrastructure/security/jose.token-service.js";

const databaseUrl = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL;
const canRun = Boolean(databaseUrl);

describe.runIf(canRun)("Bookings DB integration", () => {
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl! }) });
  const tokens = new JoseTokenService("test-secret-at-least-32-characters-long", "60m");
  const hasher = new BcryptHasher(4);
  const app = createApp({
    userRepository: new PrismaUserRepository(prisma),
    eventRepository: new PrismaEventRepository(prisma),
    bookingRepository: new PrismaBookingRepository(prisma),
    passwordHasher: hasher,
    tokenService: tokens,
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

  it("never oversells under concurrent bookings", async () => {
    await prisma.user.create({
      data: {
        name: "Admin",
        email: "admin@example.com",
        passwordHash: await hasher.hash("Password123!"),
        role: "ADMIN",
      },
    });
    const event = await prisma.event.create({
      data: {
        code: "CONF-1",
        name: "Conf",
        venue: "Hall",
        category: "conf",
        startsAt: new Date("2027-01-01T00:00:00Z"),
        price: 100,
        seatsAvailable: 5,
      },
    });

    const users = await Promise.all(
      Array.from({ length: 12 }, async (_, i) =>
        prisma.user.create({
          data: {
            name: `U${i}`,
            email: `u${i}@example.com`,
            passwordHash: await hasher.hash("Password123!"),
            role: "USER",
          },
        }),
      ),
    );
    const userTokens = await Promise.all(
      users.map((u: { id: string; email: string }) =>
        tokens.sign({ sub: u.id, role: "USER", email: u.email }),
      ),
    );

    const results = await Promise.all(
      userTokens.map((t: string) =>
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set("Authorization", `Bearer ${t}`)
          .send({ tickets: 1 }),
      ),
    );

    const success = results.filter((r: { status: number }) => r.status === 201).length;
    const conflicts = results.filter((r: { status: number }) => r.status === 409).length;
    expect(success).toBe(5);
    expect(conflicts).toBe(7);

    const after = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(after.seatsAvailable).toBe(0);
    expect(await prisma.booking.count({ where: { eventId: event.id } })).toBe(5);
  });
});
