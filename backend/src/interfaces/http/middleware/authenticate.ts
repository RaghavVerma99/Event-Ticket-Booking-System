import type { NextFunction, Request, Response } from "express";
import { UnauthorizedError } from "../../../domain/errors.js";
import type { TokenService, UserRepository } from "../../../application/ports.js";
import { env } from "../../../config/env.js";

export type AuthenticatedRequest = Request & {
  user?: { id: string; role: "USER" | "ADMIN"; email: string; name: string; createdAt: Date };
};

async function resolveUser(
  req: AuthenticatedRequest,
  tokens: TokenService,
  users: UserRepository,
): Promise<AuthenticatedRequest["user"] | null> {
  const header = req.headers.authorization;
  const bearer = header?.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : undefined;
  const cookieToken = (req.cookies as Record<string, unknown> | undefined)?.[env.COOKIE_NAME];
  const token = bearer || (typeof cookieToken === "string" ? cookieToken : undefined);
  if (!token) return null;

  const payload = await tokens.verify(token);
  const user = await users.findById(payload.sub);
  if (!user) throw new UnauthorizedError("INVALID_TOKEN", "Invalid authentication token.");
  return {
    id: user.id,
    role: user.role,
    email: user.email,
    name: user.name,
    createdAt: user.createdAt,
  };
}

export function createAuthenticate(tokens: TokenService, users: UserRepository) {
  return async (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    try {
      const user = await resolveUser(req, tokens, users);
      if (!user) {
        next(new UnauthorizedError("UNAUTHENTICATED", "Authentication is required."));
        return;
      }
      req.user = user;
      next();
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        next(err);
        return;
      }
      next(new UnauthorizedError("INVALID_TOKEN", "Invalid or expired authentication token."));
    }
  };
}

export function createOptionalAuthenticate(tokens: TokenService, users: UserRepository) {
  return async (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    try {
      const user = await resolveUser(req, tokens, users);
      if (user) req.user = user;
      next();
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        next(err);
        return;
      }
      next(new UnauthorizedError("INVALID_TOKEN", "Invalid or expired authentication token."));
    }
  };
}
