import { Router } from "express";
import type { EventService } from "../../../application/event.service.js";
import { asyncHandler } from "../middleware/async-handler.js";
import { validate } from "../middleware/validate.js";
import { createEventSchema, eventIdSchema, listEventsSchema, searchEventsSchema, updateEventSchema } from "../schemas/event.schema.js";
import { createEventController } from "../controllers/event.controller.js";
import type { RequestHandler } from "express";

export function createEventRouter(events: EventService, authenticate: RequestHandler, requireAdmin: RequestHandler) {
  const router = Router();
  const controller = createEventController(events);

  // Public reads
  router.get("/", validate(listEventsSchema), asyncHandler(controller.list));
  router.get("/search", validate(searchEventsSchema), asyncHandler(controller.search));
  router.get("/:id", validate(eventIdSchema), asyncHandler(controller.getById));

  // Admin writes
  router.post("/", authenticate, requireAdmin, validate(createEventSchema), asyncHandler(controller.create));
  router.put("/:id", authenticate, requireAdmin, validate(updateEventSchema), asyncHandler(controller.update));
  router.delete("/:id", authenticate, requireAdmin, validate(eventIdSchema), asyncHandler(controller.remove));

  return router;
}
