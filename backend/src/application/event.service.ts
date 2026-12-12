import { AppError, ConflictError, NotFoundError } from "../domain/errors.js";
import type {
  EventCreateInput,
  EventRecord,
  EventRepository,
  EventSearchInput,
  EventUpdateInput,
} from "./ports.js";

function normalizeCode(code: string) {
  return code.trim().toUpperCase();
}

export class EventService {
  constructor(private readonly events: EventRepository) {}

  async create(input: EventCreateInput): Promise<EventRecord> {
    const code = normalizeCode(input.code);
    const existing = await this.events.findByCode(code);
    if (existing) {
      throw new ConflictError("EVENT_CODE_TAKEN", "An event with this code already exists.");
    }
    return this.events.create({ ...input, code });
  }

  async update(id: string, input: EventUpdateInput): Promise<EventRecord> {
    const current = await this.events.findById(id);
    if (!current) throw new NotFoundError("EVENT_NOT_FOUND", "Event not found.");

    const next: EventUpdateInput = { ...input };
    if (input.code !== undefined) {
      const code = normalizeCode(input.code);
      const existing = await this.events.findByCode(code);
      if (existing && existing.id !== id) {
        throw new ConflictError("EVENT_CODE_TAKEN", "An event with this code already exists.");
      }
      next.code = code;
    }

    const updated = await this.events.update(id, next);
    if (!updated) throw new NotFoundError("EVENT_NOT_FOUND", "Event not found.");
    return updated;
  }

  async delete(id: string): Promise<void> {
    const ok = await this.events.softDelete(id);
    if (!ok) throw new NotFoundError("EVENT_NOT_FOUND", "Event not found.");
  }

  async getById(id: string): Promise<EventRecord> {
    const event = await this.events.findById(id);
    if (!event) throw new NotFoundError("EVENT_NOT_FOUND", "Event not found.");
    return event;
  }

  async list(input: {
    page: number;
    limit: number;
    sort?: EventSearchInput["sort"];
    order?: EventSearchInput["order"];
    includePast?: boolean;
  }) {
    return this.events.listUpcoming(input);
  }

  async search(input: EventSearchInput) {
    if (input.from && input.to && input.from.getTime() > input.to.getTime()) {
      throw new AppError("INVALID_RANGE", "from must be <= to", 400, {
        from: input.from,
        to: input.to,
      });
    }
    if (
      input.minPrice !== undefined &&
      input.maxPrice !== undefined &&
      input.minPrice > input.maxPrice
    ) {
      throw new AppError("INVALID_RANGE", "minPrice must be <= maxPrice", 400, {
        minPrice: input.minPrice,
        maxPrice: input.maxPrice,
      });
    }

    const normalized: EventSearchInput = {
      ...input,
      q: input.q?.trim() || undefined,
      name: input.name?.trim() || undefined,
      venue: input.venue?.trim() || undefined,
      category: input.category?.trim() || undefined,
    };
    return this.events.search(normalized);
  }
}
