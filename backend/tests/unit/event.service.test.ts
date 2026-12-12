import { describe, expect, it } from "vitest";
import { EventService } from "../../src/application/event.service.js";
import { ConflictError, NotFoundError } from "../../src/domain/errors.js";
import type {
  EventCreateInput,
  EventRecord,
  EventRepository,
  EventSearchInput,
  EventUpdateInput,
} from "../../src/application/ports.js";

class InMemoryEventRepo implements EventRepository {
  items: EventRecord[] = [];
  async create(input: EventCreateInput): Promise<EventRecord> {
    const now = new Date("2026-12-11T00:00:00.000Z");
    const event: EventRecord = {
      id: `evt-${this.items.length + 1}`,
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
    e.deletedAt = new Date("2026-12-11T02:00:00.000Z");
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
    const items = this.items.filter(
      (e) => !e.deletedAt && (input.includePast || e.startsAt.getTime() > now),
    );
    return { items, total: items.length };
  }
  async search(input: EventSearchInput) {
    const now = Date.now();
    let items = this.items.filter(
      (e) => !e.deletedAt && (input.includePast || e.startsAt.getTime() > now),
    );
    if (input.q) {
      const q = input.q.toLowerCase();
      items = items.filter(
        (e) =>
          e.name.toLowerCase().includes(q) ||
          e.venue.toLowerCase().includes(q) ||
          e.category.toLowerCase().includes(q),
      );
    }
    if (input.category)
      items = items.filter((e) => e.category.toLowerCase() === input.category!.toLowerCase());
    if (input.venue)
      items = items.filter((e) => e.venue.toLowerCase().includes(input.venue!.toLowerCase()));
    if (input.minPrice !== undefined) items = items.filter((e) => e.price >= input.minPrice!);
    if (input.maxPrice !== undefined) items = items.filter((e) => e.price <= input.maxPrice!);
    if (input.from) items = items.filter((e) => e.startsAt >= input.from!);
    if (input.to) items = items.filter((e) => e.startsAt <= input.to!);
    return { items, total: items.length };
  }
}

const base = {
  name: "Summit",
  venue: "Hall A",
  category: "conference",
  startsAt: new Date("2027-01-01T10:00:00.000Z"),
  price: 1000,
  seatsAvailable: 50,
};

describe("EventService", () => {
  it("creates event and normalizes code", async () => {
    const svc = new EventService(new InMemoryEventRepo());
    const event = await svc.create({ ...base, code: " summit-2027 " });
    expect(event.code).toBe("SUMMIT-2027");
  });

  it("rejects duplicate code case-insensitively", async () => {
    const repo = new InMemoryEventRepo();
    const svc = new EventService(repo);
    await svc.create({ ...base, code: "SUMMIT-2027" });
    await expect(svc.create({ ...base, code: "summit-2027" })).rejects.toBeInstanceOf(
      ConflictError,
    );
  });

  it("allows updating an event while keeping its own code", async () => {
    const repo = new InMemoryEventRepo();
    const svc = new EventService(repo);
    const created = await svc.create({ ...base, code: "SUMMIT-2027" });
    const updated = await svc.update(created.id, { code: "summit-2027", price: 1200 });
    expect(updated.code).toBe("SUMMIT-2027");
    expect(updated.price).toBe(1200);
  });

  it("rejects update to another event's code", async () => {
    const repo = new InMemoryEventRepo();
    const svc = new EventService(repo);
    const a = await svc.create({ ...base, code: "A-1" });
    await svc.create({ ...base, code: "B-1" });
    await expect(svc.update(a.id, { code: "b-1" })).rejects.toBeInstanceOf(ConflictError);
  });

  it("soft-deletes and hides event", async () => {
    const repo = new InMemoryEventRepo();
    const svc = new EventService(repo);
    const created = await svc.create({ ...base, code: "DEL-1" });
    await svc.delete(created.id);
    await expect(svc.getById(created.id)).rejects.toBeInstanceOf(NotFoundError);
  });

  it("searches with filters", async () => {
    const repo = new InMemoryEventRepo();
    const svc = new EventService(repo);
    await svc.create({
      ...base,
      code: "A",
      name: "JS Conf",
      category: "conference",
      venue: "Mumbai",
      price: 500,
    });
    await svc.create({
      ...base,
      code: "B",
      name: "Rock Show",
      category: "concert",
      venue: "Delhi",
      price: 2000,
    });
    const res = await svc.search({
      q: "js",
      category: "conference",
      minPrice: 100,
      maxPrice: 1000,
      page: 1,
      limit: 20,
    });
    expect(res.items).toHaveLength(1);
    expect(res.items[0].code).toBe("A");
  });

  it("rejects inverted date and price ranges with INVALID_RANGE", async () => {
    const svc = new EventService(new InMemoryEventRepo());
    await expect(
      svc.search({
        from: new Date("2027-01-01T00:00:00Z"),
        to: new Date("2020-01-01T00:00:00Z"),
        page: 1,
        limit: 20,
      }),
    ).rejects.toMatchObject({ code: "INVALID_RANGE", status: 400 });

    await expect(
      svc.search({ minPrice: 500, maxPrice: 100, page: 1, limit: 20 }),
    ).rejects.toMatchObject({ code: "INVALID_RANGE", status: 400 });
  });
});
