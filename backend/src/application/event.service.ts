import { ConflictError, NotFoundError } from "../domain/errors.js";
import type { EventCreateInput, EventRecord, EventRepository, EventSearchInput, EventUpdateInput } from "./ports.js";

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

  async list(page: number, limit: number) {
    return this.events.listUpcoming(page, limit);
  }

  async search(input: EventSearchInput) {
    const normalized: EventSearchInput = {
      ...input,
      q: input.q?.trim() || undefined,
      venue: input.venue?.trim() || undefined,
      category: input.category?.trim() || undefined,
    };
    return this.events.search(normalized);
  }
}
