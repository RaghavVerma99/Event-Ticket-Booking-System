import type { NextFunction, Response } from "express";
import { ForbiddenError, UnauthorizedError } from "../../../domain/errors.js";
import type { AuthenticatedRequest } from "./authenticate.js";
import type { Role } from "../../../application/ports.js";

export function requireRole(...roles: Role[]) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    if (!req.user) {
      next(new UnauthorizedError("UNAUTHENTICATED", "Authentication is required."));
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(new ForbiddenError());
      return;
    }
    next();
  };
}
