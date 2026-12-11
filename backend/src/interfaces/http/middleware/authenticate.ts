import type { NextFunction, Request, Response } from "express";
import { UnauthorizedError } from "../../../domain/errors.js";
import type { TokenService, UserRepository } from "../../../application/ports.js";
import { env } from "../../../config/env.js";

export type AuthenticatedRequest = Request & {
  user?: { id: string; role: "USER" | "ADMIN"; email: string; name: string; createdAt: Date };
};

export function createAuthenticate(tokens: TokenService, users: UserRepository) {
  return async (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    const header = req.headers.authorization;
    const bearer = header?.startsWith("Bearer ")
      ? header.slice("Bearer ".length).trim()
      : undefined;
    const cookieToken = (req.cookies as Record<string, unknown> | undefined)?.[env.COOKIE_NAME];
    const token = bearer || (typeof cookieToken === "string" ? cookieToken : undefined);

    if (!token) {
      next(new UnauthorizedError("UNAUTHENTICATED", "Authentication is required."));
      return;
    }

    try {
      const payload = await tokens.verify(token);
      const user = await users.findById(payload.sub);
      if (!user) {
        next(new UnauthorizedError("INVALID_TOKEN", "Invalid authentication token."));
        return;
      }
      req.user = {
        id: user.id,
        role: user.role,
        email: user.email,
        name: user.name,
        createdAt: user.createdAt,
      };
      next();
    } catch {
      next(new UnauthorizedError("INVALID_TOKEN", "Invalid or expired authentication token."));
    }
  };
}
