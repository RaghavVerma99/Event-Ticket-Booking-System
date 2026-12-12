import { Router } from "express";
import type { EventService } from "../../../application/event.service.js";
import type { BookingService } from "../../../application/booking.service.js";
import { asyncHandler } from "../middleware/async-handler.js";
import { validate } from "../middleware/validate.js";
import {
  createEventSchema,
  eventIdSchema,
  listEventsSchema,
  searchEventsSchema,
  updateEventSchema,
} from "../schemas/event.schema.js";
import { addSeatsSchema, bookSchema } from "../schemas/booking.schema.js";
import { createEventController } from "../controllers/event.controller.js";
import { createBookingController } from "../controllers/booking.controller.js";
import type { RequestHandler } from "express";

export function createEventRouter(
  events: EventService,
  authenticate: RequestHandler,
  requireAdmin: RequestHandler,
  bookings?: BookingService,
  optionalAuthenticate?: RequestHandler,
) {
  const router = Router();
  const controller = createEventController(events);
  const maybeAuth = optionalAuthenticate ?? ((_req, _res, next) => next());

  // Public reads (optional auth so admins can request past events)
  router.get("/", maybeAuth, validate(listEventsSchema), asyncHandler(controller.list));
  router.get("/search", maybeAuth, validate(searchEventsSchema), asyncHandler(controller.search));
  router.get("/:id", validate(eventIdSchema), asyncHandler(controller.getById));

  // Admin writes
  router.post(
    "/",
    authenticate,
    requireAdmin,
    validate(createEventSchema),
    asyncHandler(controller.create),
  );
  router.put(
    "/:id",
    authenticate,
    requireAdmin,
    validate(updateEventSchema),
    asyncHandler(controller.update),
  );
  router.delete(
    "/:id",
    authenticate,
    requireAdmin,
    validate(eventIdSchema),
    asyncHandler(controller.remove),
  );

  if (bookings) {
    const bookingController = createBookingController(bookings);
    router.post(
      "/:id/book",
      authenticate,
      validate(bookSchema),
      asyncHandler(bookingController.book),
    );
    router.post(
      "/:id/add-seats",
      authenticate,
      requireAdmin,
      validate(addSeatsSchema),
      asyncHandler(bookingController.addSeats),
    );
  }

  return router;
}
