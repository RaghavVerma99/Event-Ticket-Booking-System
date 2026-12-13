import { describe, expect, it, vi } from "vitest";
import type { NextFunction, Request, Response } from "express";
import { createLimiter } from "../../src/interfaces/http/middleware/rate-limit.js";
import { AppError } from "../../src/domain/errors.js";

function fakeReq(ip = "1.2.3.4") {
  return { ip, socket: { remoteAddress: ip } } as unknown as Request;
}

describe("createLimiter", () => {
  it("allows requests under the limit and blocks over the limit", () => {
    const limiter = createLimiter({
      windowMs: 60_000,
      max: 2,
      message: "slow down",
      enabled: () => true,
    });
    const req = fakeReq();
    const next = vi.fn();
    limiter(req, {} as Response, next as unknown as NextFunction);
    limiter(req, {} as Response, next as unknown as NextFunction);
    limiter(req, {} as Response, next as unknown as NextFunction);

    expect(next).toHaveBeenCalledTimes(3);
    expect(next.mock.calls[0][0]).toBeUndefined();
    expect(next.mock.calls[1][0]).toBeUndefined();
    const err = next.mock.calls[2][0] as unknown as AppError;
    expect(err).toBeInstanceOf(AppError);
    expect(err.code).toBe("RATE_LIMITED");
    expect(err.status).toBe(429);
    expect((err.details as { retryAfterSeconds: number }).retryAfterSeconds).toBeGreaterThan(0);
  });

  it("is a no-op when disabled", () => {
    const limiter = createLimiter({
      windowMs: 60_000,
      max: 1,
      message: "slow down",
      enabled: () => false,
    });
    const req = fakeReq();
    const next = vi.fn();
    limiter(req, {} as Response, next as unknown as NextFunction);
    limiter(req, {} as Response, next as unknown as NextFunction);
    expect(next).toHaveBeenCalledTimes(2);
    expect(next.mock.calls[1][0]).toBeUndefined();
  });
});
