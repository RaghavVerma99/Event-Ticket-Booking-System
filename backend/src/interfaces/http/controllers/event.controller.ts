import type { Request, Response } from "express";
import type { EventService } from "../../../application/event.service.js";
import type { AuthenticatedRequest } from "../middleware/authenticate.js";

function toPublicEvent<T extends { deletedAt?: unknown }>(event: T) {
  const { deletedAt: _deletedAt, ...rest } = event;
  return rest;
}

function canIncludePast(req: AuthenticatedRequest) {
  return req.user?.role === "ADMIN";
}

export function createEventController(events: EventService) {
  return {
    list: async (req: AuthenticatedRequest, res: Response) => {
      const { page, limit, sort, order, includePast } = req.query as unknown as {
        page: number;
        limit: number;
        sort?: "startsAt" | "price" | "name";
        order?: "asc" | "desc";
        includePast?: boolean;
      };
      const allowPast = includePast === true && canIncludePast(req);
      const result = await events.list({ page, limit, sort, order, includePast: allowPast });
      res.setHeader("X-Total-Count", String(result.total));
      res.setHeader("X-Page", String(page));
      res.setHeader("X-Limit", String(limit));
      res.status(200).json(result.items.map(toPublicEvent));
    },

    search: async (req: AuthenticatedRequest, res: Response) => {
      const q = req.query as unknown as {
        q?: string;
        name?: string;
        venue?: string;
        category?: string;
        from?: Date;
        to?: Date;
        startDate?: Date;
        endDate?: Date;
        minPrice?: number;
        maxPrice?: number;
        page: number;
        limit: number;
        sort?: "startsAt" | "price" | "name";
        order?: "asc" | "desc";
        includePast?: boolean;
      };
      const allowPast = q.includePast === true && canIncludePast(req);
      const result = await events.search({
        q: q.q,
        name: q.name,
        venue: q.venue,
        category: q.category,
        from: q.from ?? q.startDate,
        to: q.to ?? q.endDate,
        minPrice: q.minPrice,
        maxPrice: q.maxPrice,
        page: q.page,
        limit: q.limit,
        sort: q.sort,
        order: q.order,
        includePast: allowPast,
      });
      res.setHeader("X-Total-Count", String(result.total));
      res.setHeader("X-Page", String(q.page));
      res.setHeader("X-Limit", String(q.limit));
      res.status(200).json(result.items.map(toPublicEvent));
    },

    getById: async (req: Request, res: Response) => {
      const event = await events.getById(String(req.params.id));
      res.status(200).json(toPublicEvent(event));
    },

    create: async (req: Request, res: Response) => {
      const event = await events.create(req.body);
      res.status(201).json(toPublicEvent(event));
    },

    update: async (req: Request, res: Response) => {
      const event = await events.update(String(req.params.id), req.body);
      res.status(200).json(toPublicEvent(event));
    },

    remove: async (req: Request, res: Response) => {
      await events.delete(String(req.params.id));
      res.status(204).send();
    },
  };
}
