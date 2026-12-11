import { Router } from "express";
import type { RequestHandler } from "express";
import type { BookingService } from "../../../application/booking.service.js";
import { asyncHandler } from "../middleware/async-handler.js";
import { validate } from "../middleware/validate.js";
import { bookingIdSchema } from "../schemas/booking.schema.js";
import { createBookingController } from "../controllers/booking.controller.js";

export function createBookingRouter(bookings: BookingService, authenticate: RequestHandler) {
  const router = Router();
  const controller = createBookingController(bookings);

  router.get("/me", authenticate, asyncHandler(controller.mine));
  router.post(
    "/:id/cancel",
    authenticate,
    validate(bookingIdSchema),
    asyncHandler(controller.cancel),
  );

  return router;
}
