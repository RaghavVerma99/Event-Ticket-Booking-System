import type { PrismaClient } from "../../generated/prisma/client.js";
import type { BookingRecord, BookingRepository, EventRecord } from "../../application/ports.js";
import { ConflictError, ForbiddenError, NotFoundError } from "../../domain/errors.js";

type EventRow = { id: string; code: string; name: string; venue: string; category: string; startsAt: Date; price: number; seatsAvailable: number; deletedAt: Date | null; createdAt: Date; updatedAt: Date };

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
    return this.prisma.$transaction(async (tx: any) => {
      // Atomic conditional decrement prevents oversell without a long-held FOR UPDATE read.
      const updated = await tx.$queryRaw<EventRow[]>`
        UPDATE "events"
        SET "seatsAvailable" = "seatsAvailable" - ${input.tickets}, "updatedAt" = NOW()
        WHERE "id" = ${input.eventId}::uuid
          AND "deletedAt" IS NULL
          AND "startsAt" > ${input.now}
          AND "seatsAvailable" >= ${input.tickets}
        RETURNING *
      `;
      const event = updated[0];
      if (!event) {
        const rows = await tx.$queryRaw<EventRow[]>`SELECT * FROM "events" WHERE "id" = ${input.eventId}::uuid`;
        const current = rows[0];
        if (!current || current.deletedAt) throw new NotFoundError("EVENT_NOT_FOUND", "Event not found.");
        if (new Date(current.startsAt) <= input.now) throw new ConflictError("EVENT_STARTED", "Event has already started.");
        if (current.seatsAvailable <= 0) throw new ConflictError("SOLD_OUT", "Event is sold out.");
        throw new ConflictError("TICKETS_EXCEED_AVAILABILITY", "Not enough seats available.", { requested: input.tickets, available: current.seatsAvailable });
      }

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
  }

  async cancel(input: { bookingId: string; userId: string; now: Date }): Promise<BookingRecord> {
    return this.prisma.$transaction(async (tx: any) => {
      const rows = await tx.$queryRaw<any[]>`SELECT * FROM "bookings" WHERE "id" = ${input.bookingId}::uuid FOR UPDATE`;
      const booking = rows[0];
      if (!booking) throw new NotFoundError("BOOKING_NOT_FOUND", "Booking not found.");
      if (booking.userId !== input.userId) throw new ForbiddenError("You cannot cancel this booking.");
      if (booking.status === "CANCELLED") throw new ConflictError("BOOKING_ALREADY_CANCELLED", "Booking is already cancelled.");

      const eventRows = await tx.$queryRaw<EventRow[]>`SELECT * FROM "events" WHERE "id" = ${booking.eventId}::uuid FOR UPDATE`;
      const event = eventRows[0];
      if (!event) throw new NotFoundError("EVENT_NOT_FOUND", "Event not found.");
      if (new Date(event.startsAt) <= input.now) throw new ConflictError("EVENT_STARTED", "Event has already started.");

      const updated = await tx.booking.update({
        where: { id: booking.id },
        data: { status: "CANCELLED", cancelledAt: input.now },
        include: { event: true },
      });
      await tx.event.update({ where: { id: event.id }, data: { seatsAvailable: { increment: booking.tickets } } });

      return mapBooking(updated);
    }, { timeout: 15000, maxWait: 15000 });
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
