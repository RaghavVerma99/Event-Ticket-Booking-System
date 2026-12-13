import { describe, expect, it, vi } from "vitest";
import type { NextFunction, Request, Response } from "express";
import { requireTrustedOrigin } from "../../src/interfaces/http/middleware/require-origin.js";
import { ForbiddenError } from "../../src/domain/errors.js";

function makeReq(overrides: Record<string, unknown> = {}) {
  return {
    method: "POST",
    headers: {},
    cookies: {},
    ...overrides,
  } as unknown as Request;
}

describe("requireTrustedOrigin", () => {
  it("allows safe methods", () => {
    const next = vi.fn();
    requireTrustedOrigin(
      makeReq({ method: "GET" }),
      {} as Response,
      next as unknown as NextFunction,
    );
    expect(next).toHaveBeenCalledWith();
  });

  it("allows bearer-authenticated unsafe requests", () => {
    const next = vi.fn();
    requireTrustedOrigin(
      makeReq({ headers: { authorization: "Bearer token" } }),
      {} as Response,
      next as unknown as NextFunction,
    );
    expect(next).toHaveBeenCalledWith();
  });

  it("rejects disallowed origin", () => {
    const next = vi.fn();
    requireTrustedOrigin(
      makeReq({ headers: { origin: "https://evil.example" } }),
      {} as Response,
      next as unknown as NextFunction,
    );
    const err = next.mock.calls[0][0];
    expect(err).toBeInstanceOf(ForbiddenError);
  });

  it("rejects cookie-authenticated unsafe requests without origin", () => {
    const next = vi.fn();
    requireTrustedOrigin(
      makeReq({ cookies: { access_token: "x" } }),
      {} as Response,
      next as unknown as NextFunction,
    );
    const err = next.mock.calls[0][0];
    expect(err).toBeInstanceOf(ForbiddenError);
  });

  it("allows unsafe requests with no origin and no auth cookie (non-browser clients)", () => {
    const next = vi.fn();
    requireTrustedOrigin(makeReq(), {} as Response, next as unknown as NextFunction);
    expect(next).toHaveBeenCalledWith();
  });
});
