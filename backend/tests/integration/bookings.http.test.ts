import crypto from "node:crypto";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import type {
  BookingRecord,
  BookingRepository,
  EventCreateInput,
  EventRecord,
  EventRepository,
  EventSearchInput,
  EventUpdateInput,
  PasswordHasher,
  TokenPayload,
  TokenService,
  UserRecord,
  UserRepository,
} from "../../src/application/ports.js";
import { ConflictError, ForbiddenError, NotFoundError } from "../../src/domain/errors.js";

class InMemoryUserRepo implements UserRepository {
  items: UserRecord[] = [];
  async findByEmail(email: string) {
    return this.items.find((u) => u.email === email) ?? null;
  }
  async findById(id: string) {
    return this.items.find((u) => u.id === id) ?? null;
  }
  async create(input: Omit<UserRecord, "id" | "createdAt" | "updatedAt">) {
    const now = new Date();
    const user: UserRecord = { id: crypto.randomUUID(), createdAt: now, updatedAt: now, ...input };
    this.items.push(user);
    return user;
  }
}
class FakeHasher implements PasswordHasher {
  async hash(p: string) {
    return `h:${p}`;
  }
  async verify(p: string, h: string) {
    return h === `h:${p}`;
  }
}
class FakeTokens implements TokenService {
  async sign(payload: TokenPayload) {
    return `token:${payload.sub}:${payload.role}`;
  }
  async verify(token: string): Promise<TokenPayload> {
    const m = token.match(/^token:(.+):(USER|ADMIN)$/);
    if (!m) throw new Error("bad");
    return { sub: m[1], role: m[2] as "USER" | "ADMIN", email: "x@example.com" };
  }
}
class InMemoryEventRepo implements EventRepository {
  items: EventRecord[] = [];
  async create(input: EventCreateInput) {
    const now = new Date();
    const e = {
      id: crypto.randomUUID(),
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
      ...input,
    };
    this.items.push(e);
    return e;
  }
  async update(id: string, input: EventUpdateInput) {
    const e = this.items.find((x) => x.id === id && !x.deletedAt);
    if (!e) return null;
    Object.assign(e, input);
    return e;
  }
  async softDelete(id: string) {
    const e = this.items.find((x) => x.id === id && !x.deletedAt);
    if (!e) return false;
    e.deletedAt = new Date();
    return true;
  }
  async findById(id: string, opts?: { includeDeleted?: boolean }) {
    return this.items.find((e) => e.id === id && (opts?.includeDeleted || !e.deletedAt)) ?? null;
  }
  async findByCode(code: string) {
    return this.items.find((e) => e.code === code) ?? null;
  }
  async listUpcoming(input?: {
    page: number;
    limit: number;
    sort?: "startsAt" | "price" | "name";
    order?: "asc" | "desc";
    includePast?: boolean;
  }) {
    const now = Date.now();
    const items = this.items.filter(
      (e) => !e.deletedAt && (input?.includePast || e.startsAt.getTime() > now),
    );
    return { items, total: items.length };
  }
  async search(input: EventSearchInput) {
    return this.listUpcoming({ page: 1, limit: 20, includePast: input.includePast });
  }
}
class InMemoryBookingRepo implements BookingRepository {
  constructor(
    private events: InMemoryEventRepo,
    private users: InMemoryUserRepo,
  ) {}
  bookings: BookingRecord[] = [];
  async book(input: { eventId: string; userId: string; tickets: number; now: Date }) {
    const event = this.events.items.find((e) => e.id === input.eventId && !e.deletedAt);
    if (!event) throw new NotFoundError("EVENT_NOT_FOUND", "Event not found.");
    if (event.startsAt <= input.now)
      throw new ConflictError("EVENT_STARTED", "Event has already started.");
    if (event.seatsAvailable <= 0) throw new ConflictError("SOLD_OUT", "Event is sold out.");
    if (input.tickets > event.seatsAvailable)
      throw new ConflictError("TICKETS_EXCEED_AVAILABILITY", "Not enough seats available.", {
        requested: input.tickets,
        available: event.seatsAvailable,
      });
    event.seatsAvailable -= input.tickets;
    const b: BookingRecord = {
      id: crypto.randomUUID(),
      userId: input.userId,
      eventId: event.id,
      tickets: input.tickets,
      unitPrice: event.price,
      totalPrice: event.price * input.tickets,
      status: "CONFIRMED",
      bookedAt: input.now,
      cancelledAt: null,
      event: {
        id: event.id,
        code: event.code,
        name: event.name,
        venue: event.venue,
        category: event.category,
        startsAt: event.startsAt,
        price: event.price,
      },
    };
    this.bookings.push(b);
    return b;
  }
  async cancel(input: { bookingId: string; userId: string; now: Date }) {
    const b = this.bookings.find((x) => x.id === input.bookingId);
    if (!b) throw new NotFoundError("BOOKING_NOT_FOUND", "Booking not found.");
    if (b.userId !== input.userId) throw new ForbiddenError("You cannot cancel this booking.");
    if (b.status === "CANCELLED")
      throw new ConflictError("BOOKING_ALREADY_CANCELLED", "Booking is already cancelled.");
    const event = this.events.items.find((e) => e.id === b.eventId);
    if (!event || event.startsAt <= input.now)
      throw new ConflictError("EVENT_STARTED", "Event has already started.");
    b.status = "CANCELLED";
    b.cancelledAt = input.now;
    event.seatsAvailable += b.tickets;
    return b;
  }
  async listByUser(userId: string) {
    return this.bookings.filter((b) => b.userId === userId);
  }
  async addSeats(input: { eventId: string; seats: number }) {
    const e = this.events.items.find((x) => x.id === input.eventId && !x.deletedAt);
    if (!e) throw new NotFoundError("EVENT_NOT_FOUND", "Event not found.");
    e.seatsAvailable += input.seats;
    return e;
  }
}

function makeApp() {
  const users = new InMemoryUserRepo();
  const events = new InMemoryEventRepo();
  const bookings = new InMemoryBookingRepo(events, users);
  const app = createApp({
    userRepository: users,
    passwordHasher: new FakeHasher(),
    tokenService: new FakeTokens(),
    eventRepository: events,
    bookingRepository: bookings,
  });
  users.items.push({
    id: "admin-1",
    name: "Admin",
    email: "admin@example.com",
    passwordHash: "h:x",
    role: "ADMIN",
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  users.items.push({
    id: "user-1",
    name: "User",
    email: "user@example.com",
    passwordHash: "h:x",
    role: "USER",
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  users.items.push({
    id: "user-2",
    name: "User2",
    email: "user2@example.com",
    passwordHash: "h:x",
    role: "USER",
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  return { app, events, bookings };
}
const adminToken = "token:admin-1:ADMIN";
const userToken = "token:user-1:USER";
const user2Token = "token:user-2:USER";

describe("Bookings HTTP", () => {
  it("books tickets and decrements seats", async () => {
    const { app, events } = makeApp();
    const ev = await events.create({
      code: "CONF-1",
      name: "Conf",
      venue: "Hall",
      category: "conf",
      startsAt: new Date("2027-01-01T00:00:00Z"),
      price: 500,
      seatsAvailable: 10,
    });

    const res = await request(app)
      .post(`/api/events/${ev.id}/book`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ tickets: 2 });
    expect(res.status).toBe(201);
    expect(res.body.totalPrice).toBe(1000);
    expect(res.body.status).toBe("CONFIRMED");

    const list = await request(app).get(`/api/events/${ev.id}`);
    expect(list.body.seatsAvailable).toBe(8);
  });

  it("rejects overbooking and invalid tickets", async () => {
    const { app, events } = makeApp();
    const ev = await events.create({
      code: "CONF-2",
      name: "Conf",
      venue: "Hall",
      category: "conf",
      startsAt: new Date("2027-01-01T00:00:00Z"),
      price: 500,
      seatsAvailable: 2,
    });

    const bad = await request(app)
      .post(`/api/events/${ev.id}/book`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ tickets: 0 });
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe("INVALID_TICKETS");

    const over = await request(app)
      .post(`/api/events/${ev.id}/book`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ tickets: 3 });
    expect(over.status).toBe(409);
    expect(over.body.error.code).toBe("TICKETS_EXCEED_AVAILABILITY");
  });

  it("lists my bookings and cancels own booking", async () => {
    const { app, events } = makeApp();
    const ev = await events.create({
      code: "CONF-3",
      name: "Conf",
      venue: "Hall",
      category: "conf",
      startsAt: new Date("2027-01-01T00:00:00Z"),
      price: 500,
      seatsAvailable: 10,
    });
    const booked = await request(app)
      .post(`/api/events/${ev.id}/book`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ tickets: 2 });

    const mine = await request(app)
      .get("/api/bookings/me")
      .set("Authorization", `Bearer ${userToken}`);
    expect(mine.status).toBe(200);
    expect(mine.body).toHaveLength(1);

    const cancel = await request(app)
      .post(`/api/bookings/${booked.body.id}/cancel`)
      .set("Authorization", `Bearer ${userToken}`);
    expect(cancel.status).toBe(200);
    expect(cancel.body.status).toBe("CANCELLED");

    const evAfter = await request(app).get(`/api/events/${ev.id}`);
    expect(evAfter.body.seatsAvailable).toBe(10);
  });

  it("prevents non-owner cancel and double cancel", async () => {
    const { app, events } = makeApp();
    const ev = await events.create({
      code: "CONF-4",
      name: "Conf",
      venue: "Hall",
      category: "conf",
      startsAt: new Date("2027-01-01T00:00:00Z"),
      price: 500,
      seatsAvailable: 10,
    });
    const booked = await request(app)
      .post(`/api/events/${ev.id}/book`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ tickets: 1 });

    const forbidden = await request(app)
      .post(`/api/bookings/${booked.body.id}/cancel`)
      .set("Authorization", `Bearer ${user2Token}`);
    expect(forbidden.status).toBe(403);

    await request(app)
      .post(`/api/bookings/${booked.body.id}/cancel`)
      .set("Authorization", `Bearer ${userToken}`);
    const second = await request(app)
      .post(`/api/bookings/${booked.body.id}/cancel`)
      .set("Authorization", `Bearer ${userToken}`);
    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe("BOOKING_ALREADY_CANCELLED");
  });

  it("rejects booking a soft-deleted event", async () => {
    const { app, events } = makeApp();
    const event = await events.create({
      code: "DEL-1",
      name: "Deleted",
      venue: "Hall",
      category: "meetup",
      startsAt: new Date("2099-01-01T00:00:00.000Z"),
      price: 100,
      seatsAvailable: 10,
    });
    const del = await request(app)
      .delete(`/api/events/${event.id}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(del.status).toBe(204);

    const book = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ tickets: 1 });
    expect(book.status).toBe(404);
    expect(book.body.error.code).toBe("EVENT_NOT_FOUND");
  });
  it("allows admin to add seats and blocks non-admin", async () => {
    const { app, events } = makeApp();
    const ev = await events.create({
      code: "CONF-5",
      name: "Conf",
      venue: "Hall",
      category: "conf",
      startsAt: new Date("2027-01-01T00:00:00Z"),
      price: 500,
      seatsAvailable: 1,
    });

    const forbidden = await request(app)
      .post(`/api/events/${ev.id}/add-seats`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ seats: 5 });
    expect(forbidden.status).toBe(403);

    const ok = await request(app)
      .post(`/api/events/${ev.id}/add-seats`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ seats: 5 });
    expect(ok.status).toBe(200);
    expect(ok.body.seatsAvailable).toBe(6);
  });
});
