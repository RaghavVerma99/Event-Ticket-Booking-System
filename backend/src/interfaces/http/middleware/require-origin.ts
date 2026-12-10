import type { NextFunction, Request, Response } from "express";
import { ForbiddenError } from "../../../domain/errors.js";
import { env } from "../../../config/env.js";

export function requireTrustedOrigin(req: Request, _res: Response, next: NextFunction) {
  // Only enforce for unsafe methods; Bearer-token clients are not CSRF-prone.
  const method = req.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    next();
    return;
  }

  const hasBearer = typeof req.headers.authorization === "string" && req.headers.authorization.startsWith("Bearer ");
  if (hasBearer) {
    next();
    return;
  }

  const origin = req.headers.origin;
  if (!origin) {
    // Non-browser clients may omit Origin; allow.
    next();
    return;
  }

  const allowed = env.CORS_ORIGIN.split(",").map((s) => s.trim()).filter(Boolean);
  if (allowed.includes(origin)) {
    next();
    return;
  }

  next(new ForbiddenError("Origin is not allowed."));
}
