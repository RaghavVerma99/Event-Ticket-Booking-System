import type { Response } from "express";
import type { BookingService } from "../../../application/booking.service.js";
import type { AuthenticatedRequest } from "../middleware/authenticate.js";

function toPublicEvent<T extends { deletedAt?: unknown }>(event: T) {
  const { deletedAt: _deletedAt, ...rest } = event;
  return rest;
}

export function createBookingController(bookings: BookingService) {
  return {
    book: async (req: AuthenticatedRequest, res: Response) => {
      const booking = await bookings.book({
        eventId: String(req.params.id),
        userId: req.user!.id,
        tickets: req.body.tickets,
      });
      res.status(201).json(booking);
    },

    cancel: async (req: AuthenticatedRequest, res: Response) => {
      const booking = await bookings.cancel({
        bookingId: String(req.params.id),
        userId: req.user!.id,
      });
      res.status(200).json(booking);
    },

    mine: async (req: AuthenticatedRequest, res: Response) => {
      const items = await bookings.myBookings(req.user!.id);
      res.status(200).json(items);
    },

    addSeats: async (req: AuthenticatedRequest, res: Response) => {
      const event = await bookings.addSeats({
        eventId: String(req.params.id),
        seats: req.body.seats,
      });
      res.status(200).json(toPublicEvent(event));
    },
  };
}
