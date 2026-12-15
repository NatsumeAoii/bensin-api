/**
 * Typed API errors (API-01/API-03).
 *
 * The transport throws only a machine-readable `code` plus structured fields
 * (`status`, `retryAfterMs`, `issues`) — never a user-facing display string.
 * Copy lives in `src/utils/api-error.ts`, keyed by `code`, so both locales
 * render correctly. `message` is set to the code (or `HTTP <status>`) purely
 * for logs and debugging.
 *
 * `CANCELLED` is a caller-initiated abort (its own `AbortSignal` fired) and
 * is deliberately distinct from `TIMEOUT` (the per-request budget expired):
 * a user navigating away mid-fetch must never be told the connection timed
 * out (API-01).
 */

export type ApiErrorCode =
  | "NETWORK_ERROR"
  | "TIMEOUT"
  | "CANCELLED"
  | "HTTP_ERROR"
  | "PARSE_ERROR"
  | "VALIDATION_ERROR"
  | "INVALID_INPUT";

export interface ApiErrorOptions {
  status?: number;
  retryAfterMs?: number;
  cause?: unknown;
  /** Zod issue paths (`provinsi.aceh.products.0.price_rupiah: message`). */
  issues?: readonly string[];
}

export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly status?: number;
  readonly retryAfterMs?: number;
  readonly issues?: readonly string[];

  constructor(code: ApiErrorCode, options: ApiErrorOptions = {}) {
    super(
      code === "HTTP_ERROR" && options.status !== undefined
        ? `HTTP ${options.status}`
        : code,
      options.cause !== undefined ? { cause: options.cause } : undefined
    );
    this.name = "ApiError";
    this.code = code;
    this.status = options.status;
    this.retryAfterMs = options.retryAfterMs;
    this.issues = options.issues;
  }
}

/** Normalizes any thrown value into an `ApiError` (unknown throws are network failures). */
export function toApiError(error: unknown): ApiError {
  return error instanceof ApiError
    ? error
    : new ApiError("NETWORK_ERROR", { cause: error });
}

export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}
