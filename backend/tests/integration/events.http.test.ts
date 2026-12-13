import crypto from "node:crypto";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import type {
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
    return { sub: m[1], role: m[2] as "USER" | "ADMIN", email: "x@example.com" };
  }
}

class InMemoryEventRepo implements EventRepository {
  items: EventRecord[] = [];
  async create(input: EventCreateInput): Promise<EventRecord> {
    const now = new Date("2026-12-11T00:00:00.000Z");
    const event: EventRecord = {
      id: crypto.randomUUID(),
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
      ...input,
    };
    this.items.push(event);
    return event;
  }
  async update(id: string, input: EventUpdateInput): Promise<EventRecord | null> {
    const idx = this.items.findIndex((e) => e.id === id && !e.deletedAt);
    if (idx < 0) return null;
    this.items[idx] = {
      ...this.items[idx],
      ...input,
      updatedAt: new Date("2026-12-11T01:00:00.000Z"),
    };
    return this.items[idx];
  }
  async softDelete(id: string): Promise<boolean> {
    const e = this.items.find((x) => x.id === id && !x.deletedAt);
    if (!e) return false;
    e.deletedAt = new Date();
    return true;
  }
  async findById(id: string, opts?: { includeDeleted?: boolean }): Promise<EventRecord | null> {
    return this.items.find((e) => e.id === id && (opts?.includeDeleted || !e.deletedAt)) ?? null;
  }
  async findByCode(code: string): Promise<EventRecord | null> {
    return this.items.find((e) => e.code === code) ?? null;
  }
  async listUpcoming(input: {
    page: number;
    limit: number;
    sort?: "startsAt" | "price" | "name";
    order?: "asc" | "desc";
    includePast?: boolean;
  }) {
    const now = Date.now();
    const all = this.items
      .filter((e) => !e.deletedAt && (input.includePast || e.startsAt.getTime() > now))
      .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
    const start = (input.page - 1) * input.limit;
    return { items: all.slice(start, start + input.limit), total: all.length };
  }
  async search(input: EventSearchInput) {
    const now = Date.now();
    let items = this.items.filter(
      (e) => !e.deletedAt && (input.includePast || e.startsAt.getTime() > now),
    );
    if (input.q) {
      const q = input.q.toLowerCase();
      items = items.filter((e) => (e.name + e.venue + e.category).toLowerCase().includes(q));
    }
    if (input.category)
      items = items.filter((e) => e.category.toLowerCase() === input.category!.toLowerCase());
    if (input.minPrice !== undefined) items = items.filter((e) => e.price >= input.minPrice!);
    if (input.maxPrice !== undefined) items = items.filter((e) => e.price <= input.maxPrice!);
    const start = (input.page - 1) * input.limit;
    return { items: items.slice(start, start + input.limit), total: items.length };
  }
}

function makeApp() {
  const users = new InMemoryUserRepo();
  const events = new InMemoryEventRepo();
  const app = createApp({
    userRepository: users,
    passwordHasher: new FakeHasher(),
    tokenService: new FakeTokens(),
    eventRepository: events,
  });

  // seed admin and normal user
  users.items.push({
    id: "admin-1",
    name: "Admin",
    email: "admin@example.com",
    passwordHash: "hashed:x",
    role: "ADMIN",
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  users.items.push({
    id: "user-1",
    name: "User",
    email: "user@example.com",
    passwordHash: "hashed:x",
    role: "USER",
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  return { app, events };
}

const adminToken = "token:admin-1:ADMIN";
const userToken = "token:user-1:USER";

const validEvent = {
  code: "CONF-2027",
  name: "Product Summit 2027",
  venue: "Grand Hyatt, Mumbai",
  category: "conference",
  startsAt: "2027-03-14T09:00:00.000Z",
  price: 1500,
  seatsAvailable: 100,
};

describe("Events HTTP", () => {
  it("allows admin to create event and public to list it", async () => {
    const { app } = makeApp();
    const created = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(validEvent);
    expect(created.status).toBe(201);
    expect(created.body.code).toBe("CONF-2027");

    const list = await request(app).get("/api/events");
    expect(list.status).toBe(200);
    expect(list.body).toHaveLength(1);
    expect(list.headers["x-total-count"]).toBe("1");
  });

  it("rejects non-admin create and invalid payload", async () => {
    const { app } = makeApp();
    const forbidden = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${userToken}`)
      .send(validEvent);
    expect(forbidden.status).toBe(403);

    const bad = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ ...validEvent, code: "", price: -1 });
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("rejects duplicate code and allows update/delete", async () => {
    const { app } = makeApp();
    await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(validEvent);
    const dup = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ ...validEvent, name: "Other" });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe("EVENT_CODE_TAKEN");

    const list = await request(app).get("/api/events");
    const id = list.body[0].id;
    const updated = await request(app)
      .put(`/api/events/${id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ price: 1800 });
    expect(updated.status).toBe(200);
    expect(updated.body.price).toBe(1800);

    const del = await request(app)
      .delete(`/api/events/${id}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(del.status).toBe(204);

    const after = await request(app).get("/api/events");
    expect(after.body).toHaveLength(0);

    const delAgain = await request(app)
      .delete(`/api/events/${id}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(delAgain.status).toBe(404);

    const missing = await request(app).get(`/api/events/${id}`);
    expect(missing.status).toBe(404);

    const updateMissing = await request(app)
      .put(`/api/events/${id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ price: 1900 });
    expect(updateMissing.status).toBe(404);
  });

  it("searches by query and price range", async () => {
    const { app } = makeApp();
    await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(validEvent);
    await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ ...validEvent, code: "ROCK-1", name: "Rock Show", category: "concert", price: 500 });

    const res = await request(app).get("/api/events/search?q=summit&minPrice=1000&maxPrice=2000");
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].code).toBe("CONF-2027");
  });

  it("returns an empty page when page is beyond last", async () => {
    const { app, events } = makeApp();
    await events.create({
      code: "ONLY-1",
      name: "Only Event",
      venue: "Hall",
      category: "meetup",
      startsAt: new Date("2099-01-01T00:00:00.000Z"),
      price: 100,
      seatsAvailable: 10,
    });

    const res = await request(app).get("/api/events?page=2&limit=20");
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
    expect(res.headers["x-total-count"]).toBe("1");
  });
  it("includes past events for admin when includePast=true", async () => {
    const { app, events } = makeApp();
    await events.create({
      code: "PAST-1",
      name: "Past Event",
      venue: "Old Hall",
      category: "meetup",
      startsAt: new Date("2020-01-01T00:00:00.000Z"),
      price: 100,
      seatsAvailable: 10,
    });
    await events.create({
      code: "FUTURE-1",
      name: "Future Event",
      venue: "New Hall",
      category: "meetup",
      startsAt: new Date("2099-01-01T00:00:00.000Z"),
      price: 100,
      seatsAvailable: 10,
    });

    const publicList = await request(app).get("/api/events/search?includePast=true");
    expect(publicList.status).toBe(200);
    expect(publicList.body.map((e: { code: string }) => e.code)).toEqual(["FUTURE-1"]);

    const adminList = await request(app)
      .get("/api/events/search?includePast=true&sort=startsAt&order=asc")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(adminList.status).toBe(200);
    expect(adminList.body.map((e: { code: string }) => e.code)).toEqual(["PAST-1", "FUTURE-1"]);

    const userList = await request(app)
      .get("/api/events?includePast=true")
      .set("Authorization", `Bearer ${userToken}`);
    expect(userList.status).toBe(200);
    expect(userList.body.map((e: { code: string }) => e.code)).toEqual(["FUTURE-1"]);
  });
});
