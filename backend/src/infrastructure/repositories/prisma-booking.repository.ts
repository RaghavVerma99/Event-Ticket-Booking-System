import type { PrismaClient } from "../../generated/prisma/client.js";
import type { BookingRecord, BookingRepository, EventRecord } from "../../application/ports.js";
import { ConflictError, ForbiddenError, NotFoundError } from "../../domain/errors.js";

function isRetryableTransactionError(err: unknown): boolean {
  if (typeof err !== "object" || err === null) return false;
  const code = (err as { code?: unknown }).code;
  // P2034: transaction conflict/deadlock/serialization; P2028: transaction timeout
  return code === "P2034" || code === "P2028";
}



function mapBooking(b: any): BookingRecord {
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
    event: b.event ? {
      id: b.event.id,
      code: b.event.code,
      name: b.event.name,
      venue: b.event.venue,
      category: b.event.category,
      startsAt: b.event.startsAt,
      price: b.event.price,
    } : undefined,
  };
}

function mapEvent(e: any): EventRecord {
  return { ...e };
}

export class PrismaBookingRepository implements BookingRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async book(input: { eventId: string; userId: string; tickets: number; now: Date }): Promise<BookingRecord> {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await this.prisma.$transaction(async (tx: any) => {
          const decremented = await tx.event.updateMany({
            where: {
              id: input.eventId,
              deletedAt: null,
              startsAt: { gt: input.now },
              seatsAvailable: { gte: input.tickets },
            },
            data: { seatsAvailable: { decrement: input.tickets } },
          });

          if (decremented.count === 0) {
            const current = await tx.event.findUnique({ where: { id: input.eventId } });
            if (!current || current.deletedAt) throw new NotFoundError("EVENT_NOT_FOUND", "Event not found.");
            if (new Date(current.startsAt) <= input.now) throw new ConflictError("EVENT_STARTED", "Event has already started.");
            if (current.seatsAvailable <= 0) throw new ConflictError("SOLD_OUT", "Event is sold out.");
            throw new ConflictError("TICKETS_EXCEED_AVAILABILITY", "Not enough seats available.", { requested: input.tickets, available: current.seatsAvailable });
          }

          const event = await tx.event.findUnique({ where: { id: input.eventId } });
          if (!event) throw new NotFoundError("EVENT_NOT_FOUND", "Event not found.");

          const booking = await tx.booking.create({
            data: {
              userId: input.userId,
              eventId: event.id,
              tickets: input.tickets,
              unitPrice: event.price,
              totalPrice: event.price * input.tickets,
              status: "CONFIRMED",
              bookedAt: input.now,
            },
            include: { event: true },
          });
          return mapBooking(booking);
        }, { timeout: 15000, maxWait: 15000 });
      } catch (err) {
        if (isRetryableTransactionError(err) && attempt < 2) continue;
        throw err;
      }
    }
    throw new ConflictError("SOLD_OUT", "Event is sold out.");
  }

  async cancel(input: { bookingId: string; userId: string; now: Date }): Promise<BookingRecord> {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await this.prisma.$transaction(async (tx: any) => {
          const booking = await tx.booking.findUnique({ where: { id: input.bookingId } });
          if (!booking) throw new NotFoundError("BOOKING_NOT_FOUND", "Booking not found.");
          if (booking.userId !== input.userId) throw new ForbiddenError("You cannot cancel this booking.");
          if (booking.status === "CANCELLED") throw new ConflictError("BOOKING_ALREADY_CANCELLED", "Booking is already cancelled.");

          const event = await tx.event.findUnique({ where: { id: booking.eventId } });
          if (!event) throw new NotFoundError("EVENT_NOT_FOUND", "Event not found.");
          if (new Date(event.startsAt) <= input.now) throw new ConflictError("EVENT_STARTED", "Event has already started.");

          const cancelled = await tx.booking.updateMany({
            where: { id: booking.id, status: "CONFIRMED" },
            data: { status: "CANCELLED", cancelledAt: input.now },
          });
          if (cancelled.count === 0) throw new ConflictError("BOOKING_ALREADY_CANCELLED", "Booking is already cancelled.");

          await tx.event.update({ where: { id: event.id }, data: { seatsAvailable: { increment: booking.tickets } } });
          const updated = await tx.booking.findUnique({ where: { id: booking.id }, include: { event: true } });
          if (!updated) throw new NotFoundError("BOOKING_NOT_FOUND", "Booking not found.");
          return mapBooking(updated);
        }, { timeout: 15000, maxWait: 15000 });
      } catch (err) {
        if (isRetryableTransactionError(err) && attempt < 2) continue;
        throw err;
      }
    }
    throw new ConflictError("BOOKING_ALREADY_CANCELLED", "Booking is already cancelled.");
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
    const result = await this.prisma.event.updateMany({
      where: { id: input.eventId, deletedAt: null },
      data: { seatsAvailable: { increment: input.seats } },
    });
    if (result.count === 0) {
      throw new NotFoundError("EVENT_NOT_FOUND", "Event not found.");
    }
    const event = await this.prisma.event.findUnique({ where: { id: input.eventId } });
    if (!event) throw new NotFoundError("EVENT_NOT_FOUND", "Event not found.");
    return mapEvent(event);
  }
}
