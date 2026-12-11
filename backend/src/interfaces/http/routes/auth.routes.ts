import { Router } from "express";
import type { AuthService } from "../../../application/auth.service.js";
import { asyncHandler } from "../middleware/async-handler.js";
import { validate } from "../middleware/validate.js";
import { loginSchema, registerSchema } from "../schemas/auth.schema.js";
import { createAuthController } from "../controllers/auth.controller.js";
import type { RequestHandler } from "express";
import { authRateLimit } from "../middleware/rate-limit.js";

export function createAuthRouter(auth: AuthService, authenticate: RequestHandler) {
  const router = Router();
  const controller = createAuthController(auth);

  router.post(
    "/register",
    authRateLimit,
    validate(registerSchema),
    asyncHandler(controller.register),
  );
  router.post("/login", authRateLimit, validate(loginSchema), asyncHandler(controller.login));
  router.post("/logout", authenticate, asyncHandler(controller.logout));
  router.get("/me", authenticate, asyncHandler(controller.me));

  return router;
}
