import type { NextFunction, Request, Response } from "express";
import type { ZodTypeAny } from "zod";
import { ValidationError } from "../../../domain/errors.js";

type Parsed = { body?: unknown; query?: unknown; params?: unknown };

export function validate(schema: ZodTypeAny) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse({
      body: req.body,
      query: req.query,
      params: req.params,
    });

    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      }));
      next(new ValidationError("Request validation failed.", details));
      return;
    }

    const data = result.data as Parsed;
    if (data.body !== undefined) req.body = data.body;
    if (data.query !== undefined) {
      // Express 5 makes req.query a getter-only property; mutate the existing object.
      const q = req.query as unknown as Record<string, unknown>;
      for (const key of Object.keys(q)) delete q[key];
      Object.assign(q, data.query as Record<string, unknown>);
    }
    if (data.params !== undefined) {
      const p = req.params as unknown as Record<string, unknown>;
      for (const key of Object.keys(p)) delete p[key];
      Object.assign(p, data.params as Record<string, unknown>);
    }
    next();
  };
}
