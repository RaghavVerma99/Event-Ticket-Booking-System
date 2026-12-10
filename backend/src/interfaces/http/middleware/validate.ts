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
    if (data.query !== undefined) req.query = data.query as Request["query"];
    if (data.params !== undefined) req.params = data.params as Request["params"];
    next();
  };
}
