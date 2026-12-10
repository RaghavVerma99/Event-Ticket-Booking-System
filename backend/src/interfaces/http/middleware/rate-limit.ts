import type { NextFunction, Request, Response } from "express";
import { AppError } from "../../../domain/errors.js";

type Entry = { count: number; resetAt: number };

export function createRateLimit(options: { windowMs: number; max: number; keyPrefix?: string }) {
  const store = new Map<string, Entry>();
  const { windowMs, max, keyPrefix = "rl" } = options;

  return (req: Request, _res: Response, next: NextFunction) => {
    const now = Date.now();
    const ip = req.ip || req.socket.remoteAddress || "unknown";
    const key = `${keyPrefix}:${ip}`;
    const entry = store.get(key);

    if (!entry || entry.resetAt <= now) {
      store.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }

    entry.count += 1;
    if (entry.count > max) {
      next(new AppError("RATE_LIMITED", "Too many requests. Try again later.", 429));
      return;
    }
    next();
  };
}
