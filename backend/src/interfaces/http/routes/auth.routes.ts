import { Router } from "express";
import type { AuthService } from "../../../application/auth.service.js";
import { asyncHandler } from "../middleware/async-handler.js";
import { validate } from "../middleware/validate.js";
import { loginSchema, registerSchema } from "../schemas/auth.schema.js";
import { createAuthController } from "../controllers/auth.controller.js";
import type { RequestHandler } from "express";
import { createRateLimit } from "../middleware/rate-limit.js";
import { env } from "../../../config/env.js";

export function createAuthRouter(auth: AuthService, authenticate: RequestHandler) {
  const router = Router();
  const controller = createAuthController(auth);
  const authLimit = env.NODE_ENV === "test" ? [] : [createRateLimit({ windowMs: 15 * 60_000, max: 20, keyPrefix: "auth" })];

  router.post("/register", ...authLimit, validate(registerSchema), asyncHandler(controller.register));
  router.post("/login", ...authLimit, validate(loginSchema), asyncHandler(controller.login));
  router.post("/logout", authenticate, asyncHandler(controller.logout));
  router.get("/me", authenticate, asyncHandler(controller.me));

  return router;
}
