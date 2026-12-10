import { z } from "zod";

export const bookSchema = z.object({
  params: z.object({ id: z.string().uuid() }),
  body: z.object({
    tickets: z.number().int().min(1),
  }),
});

export const addSeatsSchema = z.object({
  params: z.object({ id: z.string().uuid() }),
  body: z.object({
    seats: z.number().int().min(1).max(1_000_000),
  }),
});

export const bookingIdSchema = z.object({
  params: z.object({ id: z.string().uuid() }),
});
