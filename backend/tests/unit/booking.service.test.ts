import { describe, expect, it } from "vitest";
import { BookingService } from "../../src/application/booking.service.js";
import { ConflictError, ForbiddenError, NotFoundError } from "../../src/domain/errors.js";
import type { BookingRecord, BookingRepository, EventRecord } from "../../src/application/ports.js";

class FakeBookingRepo implements BookingRepository {
  events: EventRecord[] = [];
  bookings: BookingRecord[] = [];

  async book(input: {
    eventId: string;
    userId: string;
    tickets: number;
    now: Date;
  }): Promise<BookingRecord> {
    const event = this.events.find((e) => e.id === input.eventId && !e.deletedAt);
    if (!event) throw new NotFoundError("EVENT_NOT_FOUND", "Event not found.");
    if (event.startsAt <= input.now)
      throw new ConflictError("EVENT_STARTED", "Event has already started.");
    if (event.seatsAvailable <= 0) throw new ConflictError("SOLD_OUT", "Event is sold out.");
    if (input.tickets > event.seatsAvailable)
      throw new ConflictError("TICKETS_EXCEED_AVAILABILITY", "Not enough seats available.", {
        requested: input.tickets,
        available: event.seatsAvailable,
      });
    event.seatsAvailable -= input.tickets;
    const booking: BookingRecord = {
      id: `b-${this.bookings.length + 1}`,
      userId: input.userId,
      eventId: event.id,
      tickets: input.tickets,
      unitPrice: event.price,
      totalPrice: event.price * input.tickets,
      status: "CONFIRMED",
      bookedAt: input.now,
      cancelledAt: null,
    };
    this.bookings.push(booking);
    return booking;
  }

  async cancel(input: { bookingId: string; userId: string; now: Date }): Promise<BookingRecord> {
    const booking = this.bookings.find((b) => b.id === input.bookingId);
    if (!booking) throw new NotFoundError("BOOKING_NOT_FOUND", "Booking not found.");
    if (booking.userId !== input.userId)
      throw new ForbiddenError("You cannot cancel this booking.");
    if (booking.status === "CANCELLED")
      throw new ConflictError("BOOKING_ALREADY_CANCELLED", "Booking is already cancelled.");
    const event = this.events.find((e) => e.id === booking.eventId);
    if (!event || event.startsAt <= input.now)
      throw new ConflictError("EVENT_STARTED", "Event has already started.");
    booking.status = "CANCELLED";
    booking.cancelledAt = input.now;
    event.seatsAvailable += booking.tickets;
    return booking;
  }

  async listByUser(userId: string): Promise<BookingRecord[]> {
    return this.bookings.filter((b) => b.userId === userId);
  }

  async addSeats(input: { eventId: string; seats: number }): Promise<EventRecord> {
    const event = this.events.find((e) => e.id === input.eventId && !e.deletedAt);
    if (!event) throw new NotFoundError("EVENT_NOT_FOUND", "Event not found.");
    event.seatsAvailable += input.seats;
    return event;
  }
}

function makeEvent(overrides: Partial<EventRecord> = {}): EventRecord {
  return {
    id: "evt-1",
    code: "E1",
    name: "Event",
    venue: "V",
    category: "cat",
    startsAt: new Date("2027-01-01T00:00:00Z"),
    price: 500,
    seatsAvailable: 10,
    deletedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

describe("BookingService", () => {
  it("books tickets and snapshots price", async () => {
    const repo = new FakeBookingRepo();
    repo.events.push(makeEvent({ price: 500, seatsAvailable: 10 }));
    const svc = new BookingService(repo);

    const booking = await svc.book({ eventId: "evt-1", userId: "u1", tickets: 2 });
    expect(booking.totalPrice).toBe(1000);
    expect(repo.events[0].seatsAvailable).toBe(8);
  });

  it("rejects invalid ticket counts", async () => {
    const repo = new FakeBookingRepo();
    repo.events.push(makeEvent());
    const svc = new BookingService(repo);
    await expect(svc.book({ eventId: "evt-1", userId: "u1", tickets: 0 })).rejects.toMatchObject({
      code: "INVALID_TICKETS",
      status: 400,
    });
    await expect(svc.book({ eventId: "evt-1", userId: "u1", tickets: 1.5 })).rejects.toMatchObject({
      code: "INVALID_TICKETS",
      status: 400,
    });
  });

  it("rejects overbooking and past events", async () => {
    const repo = new FakeBookingRepo();
    repo.events.push(makeEvent({ seatsAvailable: 2 }));
    const svc = new BookingService(repo);
    await expect(svc.book({ eventId: "evt-1", userId: "u1", tickets: 3 })).rejects.toBeInstanceOf(
      ConflictError,
    );

    repo.events[0] = makeEvent({ startsAt: new Date("2020-01-01T00:00:00Z") });
    await expect(svc.book({ eventId: "evt-1", userId: "u1", tickets: 1 })).rejects.toBeInstanceOf(
      ConflictError,
    );
  });

  it("cancels own booking before start and returns seats", async () => {
    const repo = new FakeBookingRepo();
    repo.events.push(makeEvent({ seatsAvailable: 10 }));
    const svc = new BookingService(repo);
    const booking = await svc.book({ eventId: "evt-1", userId: "u1", tickets: 2 });
    const cancelled = await svc.cancel({ bookingId: booking.id, userId: "u1" });
    expect(cancelled.status).toBe("CANCELLED");
    expect(repo.events[0].seatsAvailable).toBe(10);
  });

  it("rejects cancel by non-owner or twice", async () => {
    const repo = new FakeBookingRepo();
    repo.events.push(makeEvent());
    const svc = new BookingService(repo);
    const booking = await svc.book({ eventId: "evt-1", userId: "u1", tickets: 1 });
    await expect(svc.cancel({ bookingId: booking.id, userId: "u2" })).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    await svc.cancel({ bookingId: booking.id, userId: "u1" });
    await expect(svc.cancel({ bookingId: booking.id, userId: "u1" })).rejects.toBeInstanceOf(
      ConflictError,
    );
  });

  it("adds seats for admin flow (service validates input)", async () => {
    const repo = new FakeBookingRepo();
    repo.events.push(makeEvent({ seatsAvailable: 1 }));
    const svc = new BookingService(repo);
    const updated = await svc.addSeats({ eventId: "evt-1", seats: 5 });
    expect(updated.seatsAvailable).toBe(6);
    await expect(svc.addSeats({ eventId: "evt-1", seats: 0 })).rejects.toMatchObject({
      code: "INVALID_SEATS",
      status: 400,
    });
  });
});
