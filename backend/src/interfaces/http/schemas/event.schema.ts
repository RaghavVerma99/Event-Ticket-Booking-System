import { z } from "zod";

const positiveInt = z.number().int().nonnegative();
const positivePrice = z.number().int().min(0).max(10_000_000);
const seats = z.number().int().min(0).max(1_000_000);

const codeField = z.string().trim().min(1).max(50).regex(/^[A-Za-z0-9_-]+$/, "Code may contain letters, numbers, _ and - only");

export const createEventSchema = z.object({
  body: z.object({
    code: codeField,
    name: z.string().trim().min(1).max(160),
    venue: z.string().trim().min(1).max(160),
    category: z.string().trim().min(1).max(50),
    startsAt: z.coerce.date(),
    price: positivePrice,
    seatsAvailable: seats,
  }),
});

export const updateEventSchema = z.object({
  params: z.object({ id: z.string().uuid() }),
  body: z.object({
    code: codeField.optional(),
    name: z.string().trim().min(1).max(160).optional(),
    venue: z.string().trim().min(1).max(160).optional(),
    category: z.string().trim().min(1).max(50).optional(),
    startsAt: z.coerce.date().optional(),
    price: positivePrice.optional(),
    seatsAvailable: seats.optional(),
  }).refine((v) => Object.keys(v).length > 0, { message: "At least one field is required" }),
});

export const eventIdSchema = z.object({
  params: z.object({ id: z.string().uuid() }),
});

export const listEventsSchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  }),
});

export const searchEventsSchema = z.object({
  query: z.object({
    q: z.string().trim().max(100).optional(),
    name: z.string().trim().max(100).optional(), // alias
    venue: z.string().trim().max(160).optional(),
    category: z.string().trim().max(50).optional(),
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
    startDate: z.coerce.date().optional(),
    endDate: z.coerce.date().optional(),
    minPrice: z.coerce.number().int().min(0).optional(),
    maxPrice: z.coerce.number().int().min(0).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  }).refine((q) => !(q.from && q.to) || q.from <= q.to, { message: "from must be <= to", path: ["from"] })
    .refine((q) => !(q.startDate && q.endDate) || q.startDate <= q.endDate, { message: "startDate must be <= endDate", path: ["startDate"] })
    .refine((q) => !(q.minPrice !== undefined && q.maxPrice !== undefined) || q.minPrice <= q.maxPrice, { message: "minPrice must be <= maxPrice", path: ["minPrice"] }),
});
