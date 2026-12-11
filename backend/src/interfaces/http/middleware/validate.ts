import type { NextFunction, Request, Response } from "express";
import type { ZodTypeAny } from "zod";
import { ValidationError } from "../../../domain/errors.js";

type Parsed = { body?: unknown; query?: unknown; params?: unknown };

function setRequestValue(req: Request, key: "query" | "params", value: unknown) {
  // Express 5 exposes req.query as a getter backed by an internal cache, so
  // mutating the object does not persist across reads. Redefine the property
  // on the request instance to make validated/coerced values observable.
  Object.defineProperty(req, key, {
    value,
    configurable: true,
    enumerable: true,
    writable: true,
  });
}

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
    if (data.query !== undefined) setRequestValue(req, "query", data.query);
    if (data.params !== undefined) setRequestValue(req, "params", data.params);
    next();
  };
}
