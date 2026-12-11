import { z } from "zod";

// Keep min validation in service so it can return domain-specific error codes
// (INVALID_TICKETS / INVALID_SEATS). Cap max here to prevent integer overflow.
const ticketsField = z.number().int().max(1_000_000);
const seatsField = z.number().int().max(1_000_000);

export const bookSchema = z.object({
  params: z.object({ id: z.string().uuid() }),
  body: z.object({
    tickets: ticketsField,
  }),
});

export const addSeatsSchema = z.object({
  params: z.object({ id: z.string().uuid() }),
  body: z.object({
    seats: seatsField,
  }),
});

export const bookingIdSchema = z.object({
  params: z.object({ id: z.string().uuid() }),
});
