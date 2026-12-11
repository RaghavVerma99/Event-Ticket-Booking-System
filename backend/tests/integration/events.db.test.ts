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

const dbUrl = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL;
const describeDb = dbUrl ? describe : describe.skip;

describeDb("Events DB integration", () => {
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: dbUrl! }) });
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

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
  });

  it("lists and searches upcoming events with coerced pagination/sort", async () => {
    const now = Date.now();
    await prisma.event.createMany({
      data: [
        {
          code: "B-SOON",
          name: "Beta",
          venue: "Alpha Hall",
          category: "conf",
          startsAt: new Date(now + 86_400_000),
          price: 100,
          seatsAvailable: 5,
        },
        {
          code: "A-LATE",
          name: "Alpha",
          venue: "Zeta Hall",
          category: "conf",
          startsAt: new Date(now + 172_800_000),
          price: 500,
          seatsAvailable: 5,
        },
        {
          code: "OLD",
          name: "Old",
          venue: "Old Hall",
          category: "conf",
          startsAt: new Date(now - 86_400_000),
          price: 50,
          seatsAvailable: 5,
        },
      ],
    });

    const list = await request(app).get("/api/events?page=1&limit=20");
    expect(list.status).toBe(200);
    expect((list.body as Array<{ code: string }>).map((e) => e.code)).toEqual(["B-SOON", "A-LATE"]);
    expect(list.headers["x-total-count"]).toBe("2");
    expect(list.body[0]).not.toHaveProperty("deletedAt");

    const sorted = await request(app).get("/api/events?sort=price&order=desc&page=1&limit=1");
    expect(sorted.status).toBe(200);
    expect(sorted.body).toHaveLength(1);
    expect(sorted.body[0].code).toBe("A-LATE");

    const byName = await request(app).get("/api/events/search?name=Alpha&page=1&limit=20");
    expect(byName.status).toBe(200);
    expect((byName.body as Array<{ code: string }>).map((e) => e.code)).toEqual(["A-LATE"]);

    const byQ = await request(app).get("/api/events/search?q=zeta");
    expect(byQ.status).toBe(200);
    expect((byQ.body as Array<{ code: string }>).map((e) => e.code)).toEqual(["A-LATE"]);

    const range = await request(app).get(
      "/api/events/search?from=2027-01-01T00:00:00Z&to=2020-01-01T00:00:00Z",
    );
    expect(range.status).toBe(400);
    expect(range.body.error.code).toBe("INVALID_RANGE");

    const priceRange = await request(app).get("/api/events/search?minPrice=500&maxPrice=100");
    expect(priceRange.status).toBe(400);
    expect(priceRange.body.error.code).toBe("INVALID_RANGE");
  });

  it("treats LIKE wildcards in search input as literal text", async () => {
    const now = Date.now();
    await prisma.event.createMany({
      data: [
        {
          code: "PCT",
          name: "100% Live",
          venue: "V",
          category: "c",
          startsAt: new Date(now + 86_400_000),
          price: 1,
          seatsAvailable: 1,
        },
        {
          code: "UND",
          name: "a_b",
          venue: "V",
          category: "c",
          startsAt: new Date(now + 86_400_000),
          price: 1,
          seatsAvailable: 1,
        },
        {
          code: "AXB",
          name: "axb",
          venue: "V",
          category: "c",
          startsAt: new Date(now + 86_400_000),
          price: 1,
          seatsAvailable: 1,
        },
      ],
    });

    const percent = await request(app).get("/api/events/search").query({ q: "%" });
    expect(percent.status).toBe(200);
    expect((percent.body as Array<{ code: string }>).map((e) => e.code)).toEqual(["PCT"]);

    const underscore = await request(app).get("/api/events/search").query({ q: "_" });
    expect(underscore.status).toBe(200);
    expect((underscore.body as Array<{ code: string }>).map((e) => e.code)).toEqual(["UND"]);

    const nameWildcard = await request(app).get("/api/events/search").query({ name: "%" });
    expect(nameWildcard.status).toBe(200);
    expect((nameWildcard.body as Array<{ code: string }>).map((e) => e.code)).toEqual(["PCT"]);
  });

  it("rejects oversized/invalid booking input with proper status codes", async () => {
    const admin = await prisma.user.create({
      data: {
        name: "A",
        email: "a@example.com",
        passwordHash: await hasher.hash("Password123!"),
        role: "ADMIN",
      },
    });
    const token = await tokens.sign({ sub: admin.id, role: "ADMIN", email: admin.email });
    const event = await prisma.event.create({
      data: {
        code: "E1",
        name: "Event",
        venue: "V",
        category: "c",
        startsAt: new Date(Date.now() + 86_400_000),
        price: 100,
        seatsAvailable: 10,
      },
    });

    const tooBig = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set("Authorization", `Bearer ${token}`)
      .send({ tickets: 999999999999 });
    expect(tooBig.status).toBe(400);
    expect(tooBig.body.error.code).toBe("VALIDATION_ERROR");

    const badSeats = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set("Authorization", `Bearer ${token}`)
      .send({ seats: -5 });
    expect(badSeats.status).toBe(400);
    expect(badSeats.body.error.code).toBe("INVALID_SEATS");

    const bigBody = await request(app)
      .post("/api/auth/register")
      .set("Content-Type", "application/json")
      .send({ name: "x".repeat(120_000), email: "big@example.com", password: "Password123!" });
    expect(bigBody.status).toBe(413);
    expect(bigBody.body.error.code).toBe("PAYLOAD_TOO_LARGE");

    const expensive = await prisma.event.create({
      data: {
        code: "EXPENSIVE",
        name: "Expensive",
        venue: "V",
        category: "c",
        startsAt: new Date(Date.now() + 86_400_000),
        price: 10_000_000,
        seatsAvailable: 1_000,
      },
    });
    const overflow = await request(app)
      .post(`/api/events/${expensive.id}/book`)
      .set("Authorization", `Bearer ${token}`)
      .send({ tickets: 1_000 });
    expect(overflow.status).toBe(400);
    expect(overflow.body.error.code).toBe("INVALID_RANGE");

    const unchanged = await request(app).get(`/api/events/${expensive.id}`);
    expect(unchanged.body.seatsAvailable).toBe(1_000);
  });
});
