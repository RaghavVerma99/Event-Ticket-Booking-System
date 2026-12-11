import type { PrismaClient } from "../../generated/prisma/client.js";
import type { BookingRecord, BookingRepository, EventRecord } from "../../application/ports.js";
import { AppError, ConflictError, ForbiddenError, NotFoundError } from "../../domain/errors.js";

function isRetryableTransactionError(err: unknown): boolean {
  if (typeof err !== "object" || err === null) return false;
  const code = (err as { code?: unknown }).code;
  // P2034: transaction conflict/deadlock/serialization; P2028: transaction timeout
  return code === "P2034" || code === "P2028";
}

type BookingWithEvent = {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  unitPrice: number;
  totalPrice: number;
  status: "CONFIRMED" | "CANCELLED";
  bookedAt: Date;
  cancelledAt: Date | null;
  event?: {
    id: string;
    code: string;
    name: string;
    venue: string;
    category: string;
    startsAt: Date;
    price: number;
  } | null;
};
function mapBooking(b: BookingWithEvent): BookingRecord {
  return {
    id: b.id,
    userId: b.userId,
    eventId: b.eventId,
    tickets: b.tickets,
    unitPrice: b.unitPrice,
    totalPrice: b.totalPrice,
    status: b.status,
    bookedAt: b.bookedAt,
    cancelledAt: b.cancelledAt ?? null,
    event: b.event
      ? {
          id: b.event.id,
          code: b.event.code,
          name: b.event.name,
          venue: b.event.venue,
          category: b.event.category,
          startsAt: b.event.startsAt,
          price: b.event.price,
        }
      : undefined,
  };
}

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

export class PrismaBookingRepository implements BookingRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async book(input: {
    eventId: string;
    userId: string;
    tickets: number;
    now: Date;
  }): Promise<BookingRecord> {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await this.prisma.$transaction(
          async (tx) => {
            // Prisma 7's generated transaction-client type omits the model
            // delegates from Omit<PrismaClient, ...>; the runtime object has them.
            const db = tx as unknown as PrismaClient;
            const decremented = await db.event.updateMany({
              where: {
                id: input.eventId,
                deletedAt: null,
                startsAt: { gt: input.now },
                seatsAvailable: { gte: input.tickets },
              },
              data: { seatsAvailable: { decrement: input.tickets } },
            });

            if (decremented.count === 0) {
              const current = await db.event.findUnique({ where: { id: input.eventId } });
              if (!current || current.deletedAt)
                throw new NotFoundError("EVENT_NOT_FOUND", "Event not found.");
              if (new Date(current.startsAt) <= input.now)
                throw new ConflictError("EVENT_STARTED", "Event has already started.");
              if (current.seatsAvailable <= 0)
                throw new ConflictError("SOLD_OUT", "Event is sold out.");
              throw new ConflictError(
                "TICKETS_EXCEED_AVAILABILITY",
                "Not enough seats available.",
                { requested: input.tickets, available: current.seatsAvailable },
              );
            }

            const event = await db.event.findUnique({ where: { id: input.eventId } });
            if (!event) throw new NotFoundError("EVENT_NOT_FOUND", "Event not found.");

            const totalPrice = event.price * input.tickets;
            if (!Number.isSafeInteger(totalPrice) || totalPrice > 2_147_483_647) {
              throw new AppError("INVALID_RANGE", "Total price exceeds the supported range.", 400, {
                unitPrice: event.price,
                tickets: input.tickets,
              });
            }

            const booking = await db.booking.create({
              data: {
                userId: input.userId,
                eventId: event.id,
                tickets: input.tickets,
                unitPrice: event.price,
                totalPrice,
                status: "CONFIRMED",
                bookedAt: input.now,
              },
              include: { event: true },
            });
            return mapBooking(booking);
          },
          { timeout: 15000, maxWait: 15000 },
        );
      } catch (err) {
        if (isRetryableTransactionError(err)) {
          if (attempt < 2) continue;
          throw new AppError(
            "SERVICE_UNAVAILABLE",
            "The booking could not be completed due to contention. Please retry.",
            503,
          );
        }
        throw err;
      }
    }
    throw new AppError(
      "SERVICE_UNAVAILABLE",
      "The booking could not be completed due to contention. Please retry.",
      503,
    );
  }

  async cancel(input: { bookingId: string; userId: string; now: Date }): Promise<BookingRecord> {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await this.prisma.$transaction(
          async (tx) => {
            // See the note in book(): the generated transaction type omits the
            // model delegates even though they exist at runtime.
            const db = tx as unknown as PrismaClient;
            const booking = await db.booking.findUnique({ where: { id: input.bookingId } });
            if (!booking) throw new NotFoundError("BOOKING_NOT_FOUND", "Booking not found.");
            if (booking.userId !== input.userId)
              throw new ForbiddenError("You cannot cancel this booking.");
            if (booking.status === "CANCELLED")
              throw new ConflictError("BOOKING_ALREADY_CANCELLED", "Booking is already cancelled.");

            const event = await db.event.findUnique({ where: { id: booking.eventId } });
            if (!event) throw new NotFoundError("EVENT_NOT_FOUND", "Event not found.");
            if (new Date(event.startsAt) <= input.now)
              throw new ConflictError("EVENT_STARTED", "Event has already started.");

            const cancelled = await db.booking.updateMany({
              where: { id: booking.id, status: "CONFIRMED" },
              data: { status: "CANCELLED", cancelledAt: input.now },
            });
            if (cancelled.count === 0)
              throw new ConflictError("BOOKING_ALREADY_CANCELLED", "Booking is already cancelled.");

            await db.event.update({
              where: { id: event.id },
              data: { seatsAvailable: { increment: booking.tickets } },
            });
            const updated = await db.booking.findUnique({
              where: { id: booking.id },
              include: { event: true },
            });
            if (!updated) throw new NotFoundError("BOOKING_NOT_FOUND", "Booking not found.");
            return mapBooking(updated);
          },
          { timeout: 15000, maxWait: 15000 },
        );
      } catch (err) {
        if (isRetryableTransactionError(err)) {
          if (attempt < 2) continue;
          throw new AppError(
            "SERVICE_UNAVAILABLE",
            "The cancellation could not be completed due to contention. Please retry.",
            503,
          );
        }
        throw err;
      }
    }
    throw new AppError(
      "SERVICE_UNAVAILABLE",
      "The cancellation could not be completed due to contention. Please retry.",
      503,
    );
  }

  async listByUser(userId: string): Promise<BookingRecord[]> {
    const bookings = await this.prisma.booking.findMany({
      where: { userId },
      include: { event: true },
      orderBy: { bookedAt: "desc" },
    });
    return bookings.map(mapBooking);
  }

  async addSeats(input: { eventId: string; seats: number }): Promise<EventRecord> {
    return this.prisma.$transaction(async (tx) => {
      const db = tx as unknown as PrismaClient;
      const result = await db.event.updateMany({
        where: { id: input.eventId, deletedAt: null },
        data: { seatsAvailable: { increment: input.seats } },
      });
      if (result.count === 0) {
        throw new NotFoundError("EVENT_NOT_FOUND", "Event not found.");
      }
      const event = await db.event.findUnique({ where: { id: input.eventId } });
      if (!event) throw new NotFoundError("EVENT_NOT_FOUND", "Event not found.");
      return mapEvent(event);
    });
  }
}
