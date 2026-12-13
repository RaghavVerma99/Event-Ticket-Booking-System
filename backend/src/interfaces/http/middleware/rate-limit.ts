import type { NextFunction, Request, Response } from "express";
import { AppError } from "../../../domain/errors.js";
import { env } from "../../../config/env.js";

type Bucket = { count: number; resetAt: number };

export function createLimiter(options: {
  windowMs: number;
  max: number;
  code?: string;
  message: string;
  enabled?: () => boolean;
}) {
  const buckets = new Map<string, Bucket>();
  const enabled = options.enabled ?? (() => env.NODE_ENV !== "test");

  // Cheap periodic cleanup to avoid unbounded growth on long-lived processes.
  const cleanupEvery = Math.max(options.windowMs, 60_000);
  let lastCleanup = Date.now();

  return (req: Request, _res: Response, next: NextFunction) => {
    if (!enabled()) {
      next();
      return;
    }

    const now = Date.now();
    if (now - lastCleanup > cleanupEvery) {
      lastCleanup = now;
      for (const [key, bucket] of buckets) {
        if (bucket.resetAt <= now) buckets.delete(key);
      }
    }

    const key = req.ip || req.socket.remoteAddress || "unknown";
    const existing = buckets.get(key);
    if (!existing || existing.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + options.windowMs });
      next();
      return;
    }

    existing.count += 1;
    if (existing.count > options.max) {
      const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      next(
        new AppError("RATE_LIMITED", options.message, 429, {
          retryAfterSeconds,
        }),
      );
      return;
    }

    next();
  };
}

export const globalRateLimit = createLimiter({
  windowMs: 60_000,
  max: 100,
  message: "Too many requests. Please slow down.",
});

export const authRateLimit = createLimiter({
  windowMs: 15 * 60_000,
  max: 10,
  message: "Too many authentication attempts. Please try again later.",
});
