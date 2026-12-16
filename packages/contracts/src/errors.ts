import { type Static, Type } from "@sinclair/typebox";

/**
 * Shared error codes (contract-summary.md, "Mã lỗi chung"). Units only ADD codes.
 * U1 addition: SESSION_SWITCH_REQUIRED (BR3.7, Functional Design Q1).
 */
export const ERROR_CODES = [
  "VALIDATION_FAILED",
  "UNAUTHENTICATED",
  "SESSION_EXPIRED",
  "WRONG_CREDENTIALS",
  "FORBIDDEN",
  "NOT_FOUND",
  "SESSION_CLOSED",
  "CART_CHANGED",
  "CART_LINE_REMOVED",
  "DISH_UNAVAILABLE",
  "STATUS_CONFLICT",
  "ORDER_CHANGED",
  "JOIN_CODE_USED",
  "JOIN_CODE_EXPIRED",
  "CONFLICT_IN_USE",
  "CHECKOUT_WAIT",
  "RATE_LIMITED",
  "CHECKOUT_FAILED",
  "ASSISTANT_UNAVAILABLE",
  "INTERNAL",
  "USERNAME_TAKEN",
  "IDEMPOTENCY_KEY_REUSED",
  "SESSION_SWITCH_REQUIRED",
  "PAYLOAD_TOO_LARGE",
  "TABLE_NAME_TAKEN",
  "NAME_TAKEN",
  "CANCEL_ALREADY_REQUESTED",
  "CANCEL_REQUEST_CLOSED",
  "IMAGE_SEARCH_UNAVAILABLE",
  "EMAIL_TAKEN",
  "INVALID_EMAIL",
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

export const ErrorCodeSchema = Type.Union(ERROR_CODES.map((c) => Type.Literal(c)));

/** HTTP status per error code. */
export const ERROR_STATUS: Record<ErrorCode, number> = {
  VALIDATION_FAILED: 400,
  UNAUTHENTICATED: 401,
  SESSION_EXPIRED: 401,
  WRONG_CREDENTIALS: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  SESSION_CLOSED: 409,
  CART_CHANGED: 409,
  CART_LINE_REMOVED: 409,
  DISH_UNAVAILABLE: 409,
  STATUS_CONFLICT: 409,
  ORDER_CHANGED: 409,
  JOIN_CODE_USED: 409,
  JOIN_CODE_EXPIRED: 410,
  CONFLICT_IN_USE: 409,
  // contract table lists 422 for U6 "Wait"; BR8.2 (U1) blocks with the same code before any change.
  CHECKOUT_WAIT: 422,
  RATE_LIMITED: 429,
  CHECKOUT_FAILED: 500,
  ASSISTANT_UNAVAILABLE: 502,
  INTERNAL: 500,
  USERNAME_TAKEN: 409,
  IDEMPOTENCY_KEY_REUSED: 422,
  SESSION_SWITCH_REQUIRED: 409,
  PAYLOAD_TOO_LARGE: 413,
  TABLE_NAME_TAKEN: 409,
  NAME_TAKEN: 409,
  // U4 (BR21.3, BR21.8)
  CANCEL_ALREADY_REQUESTED: 409,
  CANCEL_REQUEST_CLOSED: 409,
  // Dish-edit redesign (NFR1, NFR5): Pixabay missing its key, down, or answering something unusable.
  IMAGE_SEARCH_UNAVAILABLE: 502,
  // Profile redesign (FR1.6, FR2.2)
  EMAIL_TAKEN: 409,
  INVALID_EMAIL: 400,
};

/** Default English message shown to users (BR9.2). */
export const ERROR_MESSAGE: Record<ErrorCode, string> = {
  VALIDATION_FAILED: "Please check the highlighted fields",
  UNAUTHENTICATED: "Please sign in",
  SESSION_EXPIRED: "Session expired — sign in again",
  WRONG_CREDENTIALS: "Wrong username or password",
  FORBIDDEN: "You don't have access",
  NOT_FOUND: "Not found",
  SESSION_CLOSED: "This session is closed",
  CART_CHANGED: "Cart changed, please review",
  CART_LINE_REMOVED: "This item was removed by another device",
  DISH_UNAVAILABLE: "This dish is no longer available",
  STATUS_CONFLICT: "This item was updated by someone else",
  ORDER_CHANGED: "Order changed, please review",
  JOIN_CODE_USED: "This QR code has already been used",
  JOIN_CODE_EXPIRED: "This QR code has expired",
  CONFLICT_IN_USE: "This is still in use",
  CHECKOUT_WAIT: "Checkout cancelled. Some items are set to Wait.",
  RATE_LIMITED: "Please try again in a few minutes",
  CHECKOUT_FAILED: "Checkout failed. Nothing was changed.",
  ASSISTANT_UNAVAILABLE: "The assistant is unavailable right now. You can still order from the menu.",
  INTERNAL: "Something went wrong",
  USERNAME_TAKEN: "This username is taken.",
  IDEMPOTENCY_KEY_REUSED: "Something went wrong, please try again",
  SESSION_SWITCH_REQUIRED: "Leave your current session first",
  PAYLOAD_TOO_LARGE: "Request is too large",
  TABLE_NAME_TAKEN: "A table with this name already exists",
  NAME_TAKEN: "This name is taken.",
  CANCEL_ALREADY_REQUESTED: "A cancel request is already pending for this item",
  CANCEL_REQUEST_CLOSED: "This cancel request is already closed",
  IMAGE_SEARCH_UNAVAILABLE: "Image search is unavailable right now. You can still upload images.",
  EMAIL_TAKEN: "This email is already used by another account.",
  INVALID_EMAIL: "Enter a valid email address.",
};

/** Error envelope `{ code, message, details? }` (BR9.2). `requestId` lets users report an error. */
export const ErrorEnvelopeSchema = Type.Object({
  code: ErrorCodeSchema,
  message: Type.String(),
  details: Type.Optional(Type.Record(Type.String(), Type.Unknown())),
  requestId: Type.Optional(Type.String()),
});
export type ErrorEnvelope = Static<typeof ErrorEnvelopeSchema>;

/** Business error thrown by core blocks; ApiLayer maps it to HTTP (C10 DomainError). */
export class DomainError extends Error {
  readonly status: number;
  constructor(
    readonly code: ErrorCode,
    readonly details?: Record<string, unknown>,
    message?: string,
  ) {
    super(message ?? ERROR_MESSAGE[code]);
    this.name = "DomainError";
    this.status = ERROR_STATUS[code];
  }

  toEnvelope(requestId?: string): ErrorEnvelope {
    return {
      code: this.code,
      message: this.message,
      ...(this.details ? { details: this.details } : {}),
      ...(requestId ? { requestId } : {}),
    };
  }
}

export function isDomainError(value: unknown): value is DomainError {
  return value instanceof DomainError;
}
