import { z } from "zod";

const positivePrice = z.number().int().min(0).max(10_000_000);
const seats = z.number().int().min(0).max(1_000_000);

const codeField = z
  .string()
  .trim()
  .min(1)
  .max(50)
  .regex(/^[A-Za-z0-9_-]+$/, "Code may contain letters, numbers, _ and - only");

const createEventBody = z
  .object({
    code: codeField.optional(),
    eventCode: codeField.optional(),
    name: z.string().trim().min(1).max(160).optional(),
    title: z.string().trim().min(1).max(160).optional(),
    venue: z.string().trim().min(1).max(160).optional(),
    location: z.string().trim().min(1).max(160).optional(),
    category: z.string().trim().min(1).max(50).optional(),
    startsAt: z.coerce.date().optional(),
    dateTime: z.coerce.date().optional(),
    price: positivePrice.optional(),
    ticketPrice: positivePrice.optional(),
    seatsAvailable: seats.optional(),
    seats: seats.optional(),
  })
  .superRefine((v, ctx) => {
    const code = v.code ?? v.eventCode;
    const name = v.name ?? v.title;
    const venue = v.venue ?? v.location;
    const category = v.category;
    const startsAt = v.startsAt ?? v.dateTime;
    const price = v.price ?? v.ticketPrice;
    const seatsAvailable = v.seatsAvailable ?? v.seats;
    const required: Array<[string, unknown]> = [
      ["code", code],
      ["name", name],
      ["venue", venue],
      ["category", category],
      ["startsAt", startsAt],
      ["price", price],
      ["seatsAvailable", seatsAvailable],
    ];
    for (const [key, val] of required) {
      if (val === undefined || val === null || (typeof val === "string" && val.trim() === "")) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: [key], message: `${key} is required` });
      }
    }
  })
  .transform((v) => ({
    code: (v.code ?? v.eventCode)!,
    name: (v.name ?? v.title)!,
    venue: (v.venue ?? v.location)!,
    category: v.category!,
    startsAt: (v.startsAt ?? v.dateTime)!,
    price: (v.price ?? v.ticketPrice)!,
    seatsAvailable: (v.seatsAvailable ?? v.seats)!,
  }));

export const createEventSchema = z.object({
  body: createEventBody,
});

const updateEventBody = z
  .object({
    code: codeField.optional(),
    eventCode: codeField.optional(),
    name: z.string().trim().min(1).max(160).optional(),
    title: z.string().trim().min(1).max(160).optional(),
    venue: z.string().trim().min(1).max(160).optional(),
    location: z.string().trim().min(1).max(160).optional(),
    category: z.string().trim().min(1).max(50).optional(),
    startsAt: z.coerce.date().optional(),
    dateTime: z.coerce.date().optional(),
    price: positivePrice.optional(),
    ticketPrice: positivePrice.optional(),
    seatsAvailable: seats.optional(),
    seats: seats.optional(),
  })
  .transform((v) => {
    const out: Record<string, unknown> = {};
    const code = v.code ?? v.eventCode;
    const name = v.name ?? v.title;
    const venue = v.venue ?? v.location;
    const startsAt = v.startsAt ?? v.dateTime;
    const price = v.price ?? v.ticketPrice;
    const seatsAvailable = v.seatsAvailable ?? v.seats;
    if (code !== undefined) out.code = code;
    if (name !== undefined) out.name = name;
    if (venue !== undefined) out.venue = venue;
    if (v.category !== undefined) out.category = v.category;
    if (startsAt !== undefined) out.startsAt = startsAt;
    if (price !== undefined) out.price = price;
    if (seatsAvailable !== undefined) out.seatsAvailable = seatsAvailable;
    return out as {
      code?: string;
      name?: string;
      venue?: string;
      category?: string;
      startsAt?: Date;
      price?: number;
      seatsAvailable?: number;
    };
  })
  .refine((v) => Object.keys(v).length > 0, { message: "At least one field is required" });

export const updateEventSchema = z.object({
  params: z.object({ id: z.string().uuid() }),
  body: updateEventBody,
});

export const eventIdSchema = z.object({
  params: z.object({ id: z.string().uuid() }),
});

const sortField = z.enum(["startsAt", "price", "name"]).default("startsAt");
const orderField = z.enum(["asc", "desc"]).default("asc");

const boolish = z
  .union([z.boolean(), z.enum(["true", "false", "1", "0"])])
  .transform((v) => v === true || v === "true" || v === "1")
  .optional();

export const listEventsSchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    sort: sortField,
    order: orderField,
    includePast: boolish,
  }),
});

export const searchEventsSchema = z.object({
  query: z.object({
    q: z.string().trim().max(100).optional(),
    name: z.string().trim().max(100).optional(), // name-only filter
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
    sort: sortField,
    order: orderField,
    includePast: boolish,
  }),
});
