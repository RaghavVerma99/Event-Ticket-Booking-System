import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import { randomUUID } from "node:crypto";
import { env } from "./config/env.js";
import { AppError } from "./domain/errors.js";
import { AuthService } from "./application/auth.service.js";
import { EventService } from "./application/event.service.js";
import { BookingService } from "./application/booking.service.js";
import type {
  BookingRepository,
  EventRepository,
  PasswordHasher,
  TokenService,
  UserRepository,
} from "./application/ports.js";
import {
  createAuthenticate,
  createOptionalAuthenticate,
} from "./interfaces/http/middleware/authenticate.js";
import { requireRole } from "./interfaces/http/middleware/require-role.js";
import { createAuthRouter } from "./interfaces/http/routes/auth.routes.js";
import { createEventRouter } from "./interfaces/http/routes/event.routes.js";
import { createBookingRouter } from "./interfaces/http/routes/booking.routes.js";
import { requireTrustedOrigin } from "./interfaces/http/middleware/require-origin.js";
import { globalRateLimit } from "./interfaces/http/middleware/rate-limit.js";

export type AppDependencies = {
  dbPing?: () => Promise<void>;
  userRepository?: UserRepository;
  passwordHasher?: PasswordHasher;
  tokenService?: TokenService;
  eventRepository?: EventRepository;
  bookingRepository?: BookingRepository;
};

export function createApp(deps: AppDependencies = {}) {
  const app = express();

  app.disable("x-powered-by");
  if (env.NODE_ENV === "production") {
    app.set("trust proxy", 1);
  }
  app.use((req, res, next) => {
    const requestId = randomUUID();
    res.locals.requestId = requestId;
    (req as express.Request & { id: string }).id = requestId;
    res.setHeader("x-request-id", requestId);
    next();
  });
  if (env.NODE_ENV !== "test") {
    app.use(
      pinoHttp({
        level: env.LOG_LEVEL,
        genReqId: (req) => (req as express.Request & { id: string }).id,
        redact: {
          paths: ["req.headers.authorization", "req.headers.cookie", "res.headers.set-cookie"],
          censor: "[redacted]",
        },
      }),
    );
  }
  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      credentials: true,
      exposedHeaders: ["X-Total-Count", "X-Page", "X-Limit", "X-Request-Id"],
    }),
  );
  app.use(express.json({ limit: "100kb" }));
  app.use(cookieParser());
  app.use(globalRateLimit);
  app.use(requireTrustedOrigin);

  app.get("/api/health", async (_req, res) => {
    let db: "up" | "down" | "skipped" = "skipped";
    if (deps.dbPing) {
      try {
        const timeoutMs = Number(process.env.HEALTHCHECK_TIMEOUT_MS ?? 2000);
        const timeout = new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("db ping timeout")), timeoutMs),
        );
        await Promise.race([deps.dbPing(), timeout]);
        db = "up";
      } catch {
        db = "down";
      }
    }

    const body = {
      status: db === "down" ? "degraded" : "ok",
      db,
      version: "0.1.0",
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    };

    res.status(db === "down" ? 503 : 200).json(body);
  });

  if (deps.userRepository && deps.passwordHasher && deps.tokenService) {
    const authService = new AuthService(
      deps.userRepository,
      deps.passwordHasher,
      deps.tokenService,
    );
    const authenticate = createAuthenticate(deps.tokenService, deps.userRepository);
    const optionalAuthenticate = createOptionalAuthenticate(deps.tokenService, deps.userRepository);
    const adminOnly = requireRole("ADMIN");

    app.use("/api/auth", createAuthRouter(authService, authenticate));

    const bookingService = deps.bookingRepository
      ? new BookingService(deps.bookingRepository)
      : undefined;

    if (deps.eventRepository) {
      const eventService = new EventService(deps.eventRepository);
      app.use(
        "/api/events",
        createEventRouter(
          eventService,
          authenticate,
          adminOnly,
          bookingService,
          optionalAuthenticate,
        ),
      );
    }

    if (bookingService) {
      app.use("/api/bookings", createBookingRouter(bookingService, authenticate));
    }
  }

  app.use((_req, res) => {
    res.status(404).json({
      error: { code: "NOT_FOUND", message: "Route not found.", requestId: res.locals.requestId },
    });
  });

  app.use(
    (err: unknown, req: express.Request, res: express.Response, _next: express.NextFunction) => {
      const requestId = res.locals.requestId as string | undefined;
      if (err instanceof AppError) {
        if (err.code === "RATE_LIMITED") {
          const details = err.details as { retryAfterSeconds?: unknown } | undefined;
          if (typeof details?.retryAfterSeconds === "number") {
            res.setHeader("Retry-After", String(details.retryAfterSeconds));
          }
        }
        res.status(err.status).json({
          error: {
            code: err.code,
            message: err.message,
            ...(err.details !== undefined ? { details: err.details } : {}),
            requestId,
          },
        });
        return;
      }

      // Malformed JSON body / oversized payload
      if (typeof err === "object" && err !== null && "type" in err) {
        const type = (err as { type?: unknown }).type;
        if (type === "entity.parse.failed") {
          res.status(400).json({
            error: { code: "VALIDATION_ERROR", message: "Malformed JSON body.", requestId },
          });
          return;
        }
        if (type === "entity.too.large") {
          res.status(413).json({
            error: {
              code: "PAYLOAD_TOO_LARGE",
              message: "Request body is too large.",
              requestId,
            },
          });
          return;
        }
      }

      const log = (
        req as express.Request & { log?: { error: (obj: unknown, msg: string) => void } }
      ).log;
      log?.error({ err, requestId }, "Unhandled request error");

      const message = err instanceof Error ? err.message : "Unexpected error";
      const isProd = env.NODE_ENV === "production";
      res.status(500).json({
        error: {
          code: "INTERNAL_ERROR",
          message: isProd ? "Internal server error." : message,
          requestId,
        },
      });
    },
  );

  return app;
}
