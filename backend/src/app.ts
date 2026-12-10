import cors from "cors";
import express from "express";
import helmet from "helmet";
import { randomUUID } from "node:crypto";
import { env } from "./config/env.js";
import { AppError } from "./domain/errors.js";

export type AppDependencies = {
  dbPing?: () => Promise<void>;
};

export function createApp(deps: AppDependencies = {}) {
  const app = express();

  app.disable("x-powered-by");
  app.use((_req, res, next) => {
    res.locals.requestId = randomUUID();
    res.setHeader("x-request-id", res.locals.requestId);
    next();
  });
  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(",").map((s) => s.trim()).filter(Boolean),
      credentials: true,
    }),
  );
  app.use(express.json({ limit: "100kb" }));

  app.get("/api/health", async (_req, res) => {
    let db: "up" | "down" | "skipped" = "skipped";
    if (deps.dbPing) {
      try {
        await deps.dbPing();
        db = "up";
      } catch {
        db = "down";
      }
    }

    const body = {
      status: db === "down" ? "degraded" : "ok",
      db,
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    };

    res.status(db === "down" ? 503 : 200).json(body);
  });

  app.use((_req, res) => {
    res.status(404).json({
      error: { code: "NOT_FOUND", message: "Route not found.", requestId: res.locals.requestId },
    });
  });

  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const requestId = res.locals.requestId as string | undefined;
    if (err instanceof AppError) {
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

    const message = err instanceof Error ? err.message : "Unexpected error";
    const isProd = env.NODE_ENV === "production";
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: isProd ? "Internal server error." : message,
        requestId,
      },
    });
  });

  return app;
}
