import type { Response } from "express";
import type { AuthService } from "../../../application/auth.service.js";
import type { AuthenticatedRequest } from "../middleware/authenticate.js";
import { env } from "../../../config/env.js";

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: env.NODE_ENV === "production",
    path: "/",
    maxAge: env.JWT_EXPIRES_MS,
  };
}

export function createAuthController(auth: AuthService) {
  return {
    register: async (req: AuthenticatedRequest, res: Response) => {
      const result = await auth.register(req.body);
      res.cookie(env.COOKIE_NAME, result.token, cookieOptions());
      res.setHeader("Cache-Control", "no-store");
      res.status(201).json(result);
    },

    login: async (req: AuthenticatedRequest, res: Response) => {
      const result = await auth.login(req.body);
      res.cookie(env.COOKIE_NAME, result.token, cookieOptions());
      res.setHeader("Cache-Control", "no-store");
      res.status(200).json(result);
    },

    logout: async (_req: AuthenticatedRequest, res: Response) => {
      res.clearCookie(env.COOKIE_NAME, { ...cookieOptions(), maxAge: 0 });
      res.setHeader("Cache-Control", "no-store");
      res.status(204).send();
    },

    me: async (req: AuthenticatedRequest, res: Response) => {
      // authenticate middleware attaches req.user
      res.setHeader("Cache-Control", "no-store");
      res.status(200).json(req.user);
    },
  };
}
