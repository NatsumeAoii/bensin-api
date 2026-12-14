/**
 * HTTP transport for the static JSON API (API-04/API-05/API-07/API-08/API-09).
 * Cache/dedup live in `./cache`, retry policy in `./retry`, errors in
 * `./errors`. A caller abort is `CANCELLED`; an expired budget is `TIMEOUT`.
 */
import type { ZodType } from "zod";
import { ApiError, isAbortError } from "./errors";
import { getFreshCached, runDeduped, setCached } from "./cache";
import {
  isRetryable,
  parseRetryAfter,
  resolveRetries,
  retryDelayMs,
  sleep,
} from "./retry";

export const DEFAULT_TIMEOUT_MS = 10_000;

/** Per-family cache freshness shared by the client and the stores (API-09). */
export const CACHE_STALE_TIMES = {
  price: 60_000,
  location: 5 * 60_000,
} as const;

export interface ApiRequestOptions {
  /** Caller cancellation. Aborting rejects with `CANCELLED`, never `TIMEOUT`. */
  signal?: AbortSignal;
  /** Per-request timeout budget in ms (API-07). Defaults to 10 s. */
  timeoutMs?: number;
  /** Cache freshness window in ms; `0` disables caching. Endpoints set defaults. */
  staleTimeMs?: number;
  /** Skip the cache read (still dedups against an in-flight request). */
  forceRefresh?: boolean;
  /** Extra attempts on 429/503 only. Default 1, clamped to 0–3. */
  retries?: number;
}

export function getApiBaseUrl(): string {
  const configuredBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();
  const baseUrl = configuredBaseUrl || import.meta.env.BASE_URL || "";
  return baseUrl.replace(/\/+$/, "");
}

function resolveTimeoutMs(timeoutMs: number | undefined): number {
  return timeoutMs !== undefined && Number.isFinite(timeoutMs) && timeoutMs > 0
    ? timeoutMs
    : DEFAULT_TIMEOUT_MS;
}

function formatIssues(
  issues: readonly { path: PropertyKey[]; message: string }[]
): string[] {
  return issues.map((issue) => {
    const path = issue.path.length > 0 ? issue.path.join(".") : "(root)";
    return `${path}: ${issue.message}`;
  });
}

async function attemptOnce<T>(
  path: string,
  schema: ZodType<T>,
  options: ApiRequestOptions
): Promise<T> {
  const callerSignal = options.signal;
  if (callerSignal?.aborted) throw new ApiError("CANCELLED");

  const controller = new AbortController();
  const timeoutId = setTimeout(
    () => controller.abort(),
    resolveTimeoutMs(options.timeoutMs)
  );
  const onCallerAbort = () => controller.abort();
  callerSignal?.addEventListener("abort", onCallerAbort);

  try {
    const response = await fetch(`${getApiBaseUrl()}${path}`, {
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new ApiError("HTTP_ERROR", {
        status: response.status,
        retryAfterMs: parseRetryAfter(response.headers.get("retry-after")),
      });
    }

    // Static hosts often answer a missing JSON file with the SPA index page
    // and a 200; treat that HTML fallback as a missing endpoint (API-11).
    const contentType = response.headers.get("content-type") ?? "";
    if (contentType.includes("text/html")) {
      throw new ApiError("HTTP_ERROR", { status: 404 });
    }

    let data: unknown;
    try {
      data = await response.json();
    } catch (error) {
      if (isAbortError(error)) throw error;
      throw new ApiError("PARSE_ERROR", { cause: error });
    }

    const parsed = schema.safeParse(data);
    if (!parsed.success) {
      const issues = formatIssues(parsed.error.issues);
      if (import.meta.env.DEV) {
        console.warn(`[api] invalid payload for ${path}`, issues);
      }
      throw new ApiError("VALIDATION_ERROR", { issues });
    }
    return parsed.data;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (isAbortError(error)) {
      throw new ApiError(callerSignal?.aborted ? "CANCELLED" : "TIMEOUT", {
        cause: error,
      });
    }
    throw new ApiError("NETWORK_ERROR", { cause: error });
  } finally {
    clearTimeout(timeoutId);
    callerSignal?.removeEventListener("abort", onCallerAbort);
  }
}

async function attemptWithRetry<T>(
  path: string,
  schema: ZodType<T>,
  options: ApiRequestOptions
): Promise<T> {
  const maxAttempts = 1 + resolveRetries(options.retries);
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await attemptOnce(path, schema, options);
    } catch (error) {
      const apiError =
        error instanceof ApiError
          ? error
          : new ApiError("NETWORK_ERROR", { cause: error });
      if (attempt === maxAttempts - 1 || !isRetryable(apiError)) {
        throw apiError;
      }
      await sleep(retryDelayMs(apiError, attempt), options.signal);
    }
  }
  throw new ApiError("NETWORK_ERROR");
}

/** Fetches and schema-validates one payload with cache, dedup, and retry. */
export async function fetchJson<T>(
  path: string,
  schema: ZodType<T>,
  options: ApiRequestOptions = {}
): Promise<T> {
  if (options.signal?.aborted) throw new ApiError("CANCELLED");

  const staleTimeMs = options.staleTimeMs ?? 0;
  if (!options.forceRefresh && staleTimeMs > 0) {
    const cached = getFreshCached<T>(path);
    if (cached !== undefined) return cached;
  }

  const run = () =>
    attemptWithRetry(path, schema, options).then((data) => {
      if (staleTimeMs > 0) setCached(path, data, staleTimeMs);
      return data;
    });

  // Signalled calls never join a shared request: one caller's abort must
  // not cancel another caller's result.
  return options.signal === undefined ? runDeduped(path, run) : run();
}
