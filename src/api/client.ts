/**
 * Public API surface (API-10): errors, cache, retry, transport, bulk
 * history, and endpoints live in their own modules; this barrel keeps the
 * existing `@/api/client` import path working for every caller and mock.
 */
export { ApiError, toApiError, isAbortError } from "./errors";
export type { ApiErrorCode, ApiErrorOptions } from "./errors";
export { apiCacheSize, clearApiCache } from "./cache";
export { parseRetryAfter } from "./retry";
export {
  CACHE_STALE_TIMES,
  DEFAULT_TIMEOUT_MS,
  fetchJson,
  getApiBaseUrl,
} from "./transport";
export type { ApiRequestOptions } from "./transport";
export { apiClient } from "./endpoints";
export type {
  GetAllHistoryOptions,
  HistoryProgress,
  HistorySettlement,
} from "./endpoints";
