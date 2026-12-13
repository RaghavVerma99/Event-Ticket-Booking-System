import { z } from "zod";

function parseDurationMs(value: string): number {
  const m = value.trim().match(/^(\d+)(ms|s|m|h|d)?$/i);
  if (!m) return 60 * 60 * 1000;
  const n = Number(m[1]);
  const unit = (m[2] ?? "s").toLowerCase();
  const mult: Record<string, number> = { ms: 1, s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 };
  return n * (mult[unit] ?? 1000);
}

const DEFAULT_JWT_SECRET = "dev-only-secret-change-me-please-1234567890";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(3000),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  DATABASE_URL: z.string().min(1).optional(),
  DIRECT_DATABASE_URL: z.string().min(1).optional(),
  JWT_SECRET: z.string().min(32).default(DEFAULT_JWT_SECRET),
  JWT_EXPIRES_IN: z.string().default("60m"),
  COOKIE_NAME: z.string().default("access_token"),
  BCRYPT_ROUNDS: z.coerce.number().int().min(4).max(15).default(12),
  CORS_ORIGIN: z.string().default("http://localhost:5173,http://127.0.0.1:5173"),
});

export type Env = z.infer<typeof envSchema> & { JWT_EXPIRES_MS: number };

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const message = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${message}`);
  }

  if (parsed.data.NODE_ENV === "production") {
    if (!source.JWT_SECRET || parsed.data.JWT_SECRET === DEFAULT_JWT_SECRET) {
      throw new Error(
        "Invalid environment configuration: JWT_SECRET must be explicitly set in production.",
      );
    }
    if (!parsed.data.DATABASE_URL) {
      throw new Error("Invalid environment configuration: DATABASE_URL is required in production.");
    }
  }

  const data = parsed.data;
  return { ...data, JWT_EXPIRES_MS: parseDurationMs(data.JWT_EXPIRES_IN) };
}

export const env = loadEnv();
