import cors from "cors";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env.js";

export type AppDependencies = {
  dbPing?: () => Promise<void>;
};

export function createApp(deps: AppDependencies = {}) {
  const app = express();

  app.disable("x-powered-by");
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
      error: { code: "NOT_FOUND", message: "Route not found." },
    });
  });

  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const message = err instanceof Error ? err.message : "Unexpected error";
    const isProd = env.NODE_ENV === "production";
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: isProd ? "Internal server error." : message,
      },
    });
  });

  return app;
}
