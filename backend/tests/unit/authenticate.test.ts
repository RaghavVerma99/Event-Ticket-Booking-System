import { describe, expect, it, vi } from "vitest";
import type { NextFunction, Request, Response } from "express";
import {
  createAuthenticate,
  createOptionalAuthenticate,
} from "../../src/interfaces/http/middleware/authenticate.js";
import { UnauthorizedError } from "../../src/domain/errors.js";

const tokens = {
  sign: vi.fn(),
  verify: vi.fn(),
};

const users = {
  findById: vi.fn(),
  findByEmail: vi.fn(),
  create: vi.fn(),
};

function req(authHeader?: string, cookieToken?: string) {
  return {
    headers: authHeader ? { authorization: authHeader } : {},
    cookies: cookieToken ? { access_token: cookieToken } : {},
  } as unknown as Request;
}

describe("authenticate middleware", () => {
  it("rejects missing token", async () => {
    const mw = createAuthenticate(tokens as never, users as never);
    const next = vi.fn();
    await mw(req(), {} as Response, next as unknown as NextFunction);
    const err = next.mock.calls[0][0] as UnauthorizedError;
    expect(err).toBeInstanceOf(UnauthorizedError);
    expect(err.code).toBe("UNAUTHENTICATED");
  });

  it("rejects invalid token", async () => {
    tokens.verify.mockRejectedValueOnce(new Error("bad"));
    const mw = createAuthenticate(tokens as never, users as never);
    const next = vi.fn();
    await mw(req("Bearer bad"), {} as Response, next as unknown as NextFunction);
    const err = next.mock.calls[0][0] as UnauthorizedError;
    expect(err).toBeInstanceOf(UnauthorizedError);
    expect(err.code).toBe("INVALID_TOKEN");
  });
});

describe("optionalAuthenticate middleware", () => {
  it("continues anonymously when token is missing", async () => {
    const mw = createOptionalAuthenticate(tokens as never, users as never);
    const next = vi.fn();
    const r = req();
    await mw(r as never, {} as Response, next as unknown as NextFunction);
    expect(next).toHaveBeenCalledWith();
    expect((r as { user?: unknown }).user).toBeUndefined();
  });

  it("ignores invalid/expired token on public routes", async () => {
    tokens.verify.mockRejectedValueOnce(new Error("expired"));
    const mw = createOptionalAuthenticate(tokens as never, users as never);
    const next = vi.fn();
    const r = req("Bearer expired-token");
    await mw(r as never, {} as Response, next as unknown as NextFunction);
    expect(next).toHaveBeenCalledWith();
    expect((r as { user?: unknown }).user).toBeUndefined();
  });
});
