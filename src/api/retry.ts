/** Retry policy for idempotent GETs (API-05/API-07): 429/503 only. */
import { ApiError } from "./errors";

export const MAX_RETRIES_CAP = 3;
export const DEFAULT_RETRIES = 1;
const MAX_RETRY_DELAY_MS = 30_000;
const BASE_BACKOFF_MS = 250;

/**
 * Parses an HTTP `Retry-After` header (delta-seconds or HTTP-date) into
 * milliseconds. A date in the past — clock skew between the static host and
 * this client — clamps to 0. Returns undefined when absent or unparseable.
 */
export function parseRetryAfter(
  value: string | null,
  now: number = Date.now()
): number | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (/^\d+$/.test(trimmed)) return Number(trimmed) * 1000;
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) return undefined;
  return Math.max(0, date - now);
}

export function resolveRetries(retries: number | undefined): number {
  if (retries === undefined) return DEFAULT_RETRIES;
  return Math.min(MAX_RETRIES_CAP, Math.max(0, Math.trunc(retries)));
}

export function isRetryable(error: ApiError): boolean {
  return (
    error.code === "HTTP_ERROR" &&
    (error.status === 429 || error.status === 503)
  );
}

/** Delay before the next attempt: `Retry-After` when given, else jittered backoff. */
export function retryDelayMs(error: ApiError, attempt: number): number {
  if (error.retryAfterMs !== undefined) {
    return Math.min(MAX_RETRY_DELAY_MS, error.retryAfterMs);
  }
  const exponential = BASE_BACKOFF_MS * 2 ** attempt;
  return Math.min(
    MAX_RETRY_DELAY_MS,
    exponential + Math.random() * BASE_BACKOFF_MS
  );
}

/** Abortable timer used between attempts; rejects `CANCELLED` on abort. */
export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new ApiError("CANCELLED"));
      return;
    }
    const onAbort = () => {
      clearTimeout(timer);
      reject(new ApiError("CANCELLED"));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}
