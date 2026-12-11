import { AppError } from "../domain/errors.js";
import type { BookingRepository } from "./ports.js";

export type Clock = { now(): Date };

const systemClock: Clock = { now: () => new Date() };

export class BookingService {
  constructor(
    private readonly bookings: BookingRepository,
    private readonly clock: Clock = systemClock,
  ) {}

  async book(input: { eventId: string; userId: string; tickets: number }) {
    if (!Number.isInteger(input.tickets) || input.tickets < 1) {
      throw new AppError("INVALID_TICKETS", "Tickets must be a whole number of at least 1.", 400, {
        tickets: input.tickets,
      });
    }
    return this.bookings.book({ ...input, now: this.clock.now() });
  }

  async cancel(input: { bookingId: string; userId: string }) {
    return this.bookings.cancel({ ...input, now: this.clock.now() });
  }

  async myBookings(userId: string) {
    return this.bookings.listByUser(userId);
  }

  async addSeats(input: { eventId: string; seats: number }) {
    if (!Number.isInteger(input.seats) || input.seats < 1) {
      throw new AppError("INVALID_SEATS", "Seats must be a whole number of at least 1.", 400, {
        seats: input.seats,
      });
    }
    return this.bookings.addSeats(input);
  }
}
