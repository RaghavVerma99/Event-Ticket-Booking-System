import type { Prisma, PrismaClient } from "../../generated/prisma/client.js";
import type {
  EventCreateInput,
  EventRecord,
  EventRepository,
  EventSearchInput,
  EventUpdateInput,
} from "../../application/ports.js";
import { ConflictError } from "../../domain/errors.js";

function mapEvent(e: {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: string;
  startsAt: Date;
  price: number;
  seatsAvailable: number;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}): EventRecord {
  return { ...e };
}

// Prisma's `contains` compiles to LIKE, where % and _ remain wildcards. Escape
// them so user input is matched literally (PostgreSQL's default escape is `\`).
function escapeLike(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/%/g, "\\%").replace(/_/g, "\\_");
}

function isPrismaUniqueError(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: unknown }).code === "P2002"
  );
}
export class PrismaEventRepository implements EventRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(input: EventCreateInput): Promise<EventRecord> {
    try {
      const event = await this.prisma.event.create({ data: input });
      return mapEvent(event);
    } catch (err) {
      if (isPrismaUniqueError(err))
        throw new ConflictError("EVENT_CODE_TAKEN", "An event with this code already exists.");
      throw err;
    }
  }

  async update(id: string, input: EventUpdateInput): Promise<EventRecord | null> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const db = tx as unknown as PrismaClient;
        const result = await db.event.updateMany({
          where: { id, deletedAt: null },
          data: input,
        });
        if (result.count === 0) return null;
        const event = await db.event.findUnique({ where: { id } });
        return event ? mapEvent(event) : null;
      });
    } catch (err) {
      if (isPrismaUniqueError(err))
        throw new ConflictError("EVENT_CODE_TAKEN", "An event with this code already exists.");
      throw err;
    }
  }

  async softDelete(id: string): Promise<boolean> {
    const result = await this.prisma.event.updateMany({
      where: { id, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    return result.count > 0;
  }

  async findById(id: string, opts?: { includeDeleted?: boolean }): Promise<EventRecord | null> {
    const event = await this.prisma.event.findUnique({ where: { id } });
    if (!event) return null;
    if (!opts?.includeDeleted && event.deletedAt) return null;
    return mapEvent(event);
  }

  async findByCode(code: string): Promise<EventRecord | null> {
    const event = await this.prisma.event.findUnique({ where: { code } });
    return event ? mapEvent(event) : null;
  }

  async listUpcoming(input: {
    page: number;
    limit: number;
    sort?: "startsAt" | "price" | "name";
    order?: "asc" | "desc";
    includePast?: boolean;
  }): Promise<{ items: EventRecord[]; total: number }> {
    const where: Prisma.EventWhereInput = { deletedAt: null };
    if (!input.includePast) where.startsAt = { gt: new Date() };
    const sort = input.sort ?? "startsAt";
    const order = input.order ?? "asc";
    const [total, items] = await this.prisma.$transaction([
      this.prisma.event.count({ where }),
      this.prisma.event.findMany({
        where,
        orderBy: { [sort]: order },
        skip: (input.page - 1) * input.limit,
        take: input.limit,
      }),
    ]);
    return { items: items.map(mapEvent), total };
  }

  async search(input: EventSearchInput): Promise<{ items: EventRecord[]; total: number }> {
    const and: Prisma.EventWhereInput[] = [{ deletedAt: null }];
    if (!input.includePast) and.push({ startsAt: { gt: new Date() } });

    if (input.q) {
      const q = escapeLike(input.q);
      and.push({
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          { venue: { contains: q, mode: "insensitive" } },
          { category: { contains: q, mode: "insensitive" } },
        ],
      });
    }
    if (input.name) {
      and.push({ name: { contains: escapeLike(input.name), mode: "insensitive" } });
    }
    if (input.venue) {
      and.push({ venue: { contains: escapeLike(input.venue), mode: "insensitive" } });
    }
    if (input.category) and.push({ category: { equals: input.category, mode: "insensitive" } });
    if (input.from || input.to)
      and.push({
        startsAt: {
          ...(input.from ? { gte: input.from } : {}),
          ...(input.to ? { lte: input.to } : {}),
        },
      });
    if (input.minPrice !== undefined || input.maxPrice !== undefined) {
      and.push({
        price: {
          ...(input.minPrice !== undefined ? { gte: input.minPrice } : {}),
          ...(input.maxPrice !== undefined ? { lte: input.maxPrice } : {}),
        },
      });
    }

    const where: Prisma.EventWhereInput = { AND: and };
    const sort = input.sort ?? "startsAt";
    const order = input.order ?? "asc";
    const [total, items] = await this.prisma.$transaction([
      this.prisma.event.count({ where }),
      this.prisma.event.findMany({
        where,
        orderBy: { [sort]: order },
        skip: (input.page - 1) * input.limit,
        take: input.limit,
      }),
    ]);
    return { items: items.map(mapEvent), total };
  }
}
