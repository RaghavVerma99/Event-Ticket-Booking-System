export type ErrorCode =
  | "VALIDATION_ERROR"
  | "INVALID_TICKETS"
  | "INVALID_SEATS"
  | "INVALID_RANGE"
  | "UNAUTHENTICATED"
  | "INVALID_TOKEN"
  | "INVALID_CREDENTIALS"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "EVENT_NOT_FOUND"
  | "BOOKING_NOT_FOUND"
  | "EMAIL_TAKEN"
  | "EVENT_CODE_TAKEN"
  | "EVENT_STARTED"
  | "SOLD_OUT"
  | "TICKETS_EXCEED_AVAILABILITY"
  | "BOOKING_ALREADY_CANCELLED"
  | "RATE_LIMITED"
  | "PAYLOAD_TOO_LARGE"
  | "INTERNAL_ERROR"
  | "SERVICE_UNAVAILABLE";

export class AppError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string,
    public readonly status: number,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export class ValidationError extends AppError {
  constructor(message = "Request validation failed.", details?: unknown) {
    super("VALIDATION_ERROR", message, 400, details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(
    code: Extract<
      ErrorCode,
      "UNAUTHENTICATED" | "INVALID_TOKEN" | "INVALID_CREDENTIALS"
    > = "UNAUTHENTICATED",
    message = "Authentication is required.",
  ) {
    super(code, message, 401);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "You do not have permission to perform this action.") {
    super("FORBIDDEN", message, 403);
  }
}

export class NotFoundError extends AppError {
  constructor(
    code: Extract<ErrorCode, "NOT_FOUND" | "EVENT_NOT_FOUND" | "BOOKING_NOT_FOUND">,
    message: string,
  ) {
    super(code, message, 404);
  }
}

export class ConflictError extends AppError {
  constructor(code: ErrorCode, message: string, details?: unknown) {
    super(code, message, 409, details);
  }
}
