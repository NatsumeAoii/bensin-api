import type { ZodType } from "zod";
import type {
  HistoryFeedResponse,
  HistoryIndexResponse,
  HistoryResponse,
  IndexResponse,
  NationalResponse,
  ProvinceResponse,
} from "../types/api";
import type {
  BrightCityResponse,
  BrightIndexResponse,
  EvIndexResponse,
  EvProvinceResponse,
  LocationCatalogResponse,
  LocationSummaryResponse,
  LpgIndexResponse,
  LpgProvinceResponse,
  SpbuCityResponse,
  SpbuIndexResponse,
} from "../types/location";
import {
  historyFeedResponseSchema,
  historyIndexResponseSchema,
  historyResponseSchema,
  indexResponseSchema,
  nationalResponseSchema,
  provinceResponseSchema,
} from "../types/schemas";
import {
  brightCityResponseSchema,
  brightIndexSchema,
  evIndexSchema,
  evProvinceResponseSchema,
  locationCatalogSchema,
  locationSummarySchema,
  lpgIndexSchema,
  lpgProvinceResponseSchema,
  spbuCityResponseSchema,
  spbuIndexSchema,
} from "../types/location-schemas";
import { isValidSlug } from "../utils/slug";

/**
 * Base URL for the static JSON API. By default, requests stay on the same
 * origin and under Vite's configured base path, so forked GitHub Pages
 * deployments read their own generated `v1/` files. `VITE_API_BASE_URL` can
 * still point the dashboard at another static API host when needed.
 */
const TIMEOUT_MS = 10_000;

type ApiErrorCode =
  | "NETWORK_ERROR"
  | "TIMEOUT"
  | "HTTP_ERROR"
  | "PARSE_ERROR"
  | "VALIDATION_ERROR"
  | "INVALID_INPUT";

interface FetchOptions {
  signal?: AbortSignal;
}

function getApiBaseUrl(): string {
  const configuredBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();
  const baseUrl = configuredBaseUrl || import.meta.env.BASE_URL || "";
  return baseUrl.replace(/\/+$/, "");
}

/**
 * Typed error class for API failures.
 * Classifies errors into network, timeout, HTTP, parse, validation, and
 * invalid-input categories for targeted error handling and user-facing
 * messages.
 */
export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly status?: number;
  readonly retryAfterMs?: number;

  constructor(
    message: string,
    code: ApiErrorCode,
    status?: number,
    retryAfterMs?: number
  ) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
    this.retryAfterMs = retryAfterMs;
  }
}

/**
 * Parse an HTTP ``Retry-After`` header (delta-seconds or HTTP date) into
 * milliseconds. Returns undefined when the value is absent or unparseable.
 */
function parseRetryAfter(value: string | null): number | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (/^\d+$/.test(trimmed)) {
    return Number(trimmed) * 1000;
  }
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) return undefined;
  return Math.max(0, date - Date.now());
}

/**
 * Fetches JSON from the API with a 10-second timeout via AbortController and
 * validates the parsed payload against a Zod schema before returning it.
 * Classifies all failure modes into typed ApiError instances.
 *
 * When a caller-provided signal is given, both the caller's signal and the
 * internal timeout signal are combined — whichever fires first aborts the
 * request. If the caller's signal is already aborted, the request is rejected
 * immediately.
 */
async function fetchJson<T>(
  path: string,
  schema: ZodType<T>,
  options?: FetchOptions
): Promise<T> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS);

  // If a caller signal is provided, forward its abort to our controller
  // so both timeout and external cancellation are respected.
  const callerSignal = options?.signal;
  let onCallerAbort: (() => void) | undefined;

  if (callerSignal) {
    if (callerSignal.aborted) {
      clearTimeout(timeoutId);
      throw new ApiError("Koneksi terlalu lama", "TIMEOUT");
    }
    onCallerAbort = () => controller.abort();
    callerSignal.addEventListener("abort", onCallerAbort);
  }

  try {
    const response = await fetch(`${getApiBaseUrl()}${path}`, {
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new ApiError(
        `HTTP ${response.status}`,
        "HTTP_ERROR",
        response.status,
        parseRetryAfter(response.headers.get("retry-after"))
      );
    }

    // Vite and some static hosts answer a missing JSON file with the SPA
    // index page and a 200 status. Treat that HTML fallback as a missing
    // endpoint so callers can render a not-found state instead of a parse
    // error.
    const contentType = response.headers.get("content-type") ?? "";
    if (contentType.includes("text/html")) {
      throw new ApiError("HTTP 404", "HTTP_ERROR", 404);
    }

    let data: unknown;
    try {
      data = await response.json();
    } catch {
      throw new ApiError("Gagal memuat data", "PARSE_ERROR");
    }

    // Validate the payload shape at the boundary before the app trusts it.
    const parsed = schema.safeParse(data);
    if (!parsed.success) {
      throw new ApiError("Format data tidak valid", "VALIDATION_ERROR");
    }
    return parsed.data;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof DOMException && error.name === "AbortError") {
      // Distinguish between caller-initiated abort and timeout
      if (callerSignal?.aborted) {
        throw new ApiError("Permintaan dibatalkan", "TIMEOUT");
      }
      throw new ApiError("Koneksi terlalu lama", "TIMEOUT");
    }
    throw new ApiError("Gagal memuat data", "NETWORK_ERROR");
  } finally {
    clearTimeout(timeoutId);
    if (callerSignal && onCallerAbort) {
      callerSignal.removeEventListener("abort", onCallerAbort);
    }
  }
}

/**
 * Guards slug-based endpoints at the client boundary so a malformed slug
 * becomes a clean typed rejection instead of an errant network request.
 * Returns a rejected promise (never throws synchronously) so every call site
 * can rely on `.catch`/`await` regardless of how it consumes the client.
 */
function fetchBySlug<T>(
  slug: string,
  buildPath: (slug: string) => string,
  schema: ZodType<T>,
  invalidMessage = "Slug provinsi tidak valid"
): Promise<T> {
  if (!isValidSlug(slug)) {
    return Promise.reject(new ApiError(invalidMessage, "INVALID_INPUT"));
  }
  return fetchJson<T>(buildPath(slug), schema);
}

export const apiClient = {
  getIndex: () =>
    fetchJson<IndexResponse>("/v1/index.json", indexResponseSchema),
  getProvince: (slug: string) =>
    fetchBySlug<ProvinceResponse>(
      slug,
      (s) => `/v1/provinsi/${s}.json`,
      provinceResponseSchema
    ),
  getNational: () =>
    fetchJson<NationalResponse>("/v1/nasional.json", nationalResponseSchema),
  getHistory: (slug: string) =>
    fetchBySlug<HistoryResponse>(
      slug,
      (s) => `/v1/history/provinsi/${s}.json`,
      historyResponseSchema
    ),
  getHistoryIndex: () =>
    fetchJson<HistoryIndexResponse>(
      "/v1/history/index.json",
      historyIndexResponseSchema
    ),
  getHistoryFeed: () =>
    fetchJson<HistoryFeedResponse>(
      "/v1/history/feed.json",
      historyFeedResponseSchema
    ),
  getAllHistory: async (slugs: string[], concurrency = 5) => {
    const validSlugs = [...new Set(slugs)].filter(isValidSlug);
    const results: PromiseSettledResult<HistoryResponse>[] = [];
    for (let offset = 0; offset < validSlugs.length; offset += concurrency) {
      const batch = validSlugs.slice(offset, offset + concurrency);
      results.push(
        ...(await Promise.allSettled(
          batch.map((slug) => apiClient.getHistory(slug))
        ))
      );
    }
    return results;
  },

  getLocationCatalog: () =>
    fetchJson<LocationCatalogResponse>(
      "/lokasi/catalog.json",
      locationCatalogSchema
    ),

  getLocationSummary: () =>
    fetchJson<LocationSummaryResponse>(
      "/lokasi/ringkasan.json",
      locationSummarySchema
    ),

  getSpbuIndex: () =>
    fetchJson<SpbuIndexResponse>("/lokasi/spbu-index.json", spbuIndexSchema),

  getLpgIndex: () =>
    fetchJson<LpgIndexResponse>("/lokasi/lpg-index.json", lpgIndexSchema),

  getEvIndex: () =>
    fetchJson<EvIndexResponse>("/lokasi/ev-index.json", evIndexSchema),

  getBrightIndex: () =>
    fetchJson<BrightIndexResponse>(
      "/lokasi/bright-index.json",
      brightIndexSchema
    ),

  getSpbuCity: (province: string, city: string) => {
    if (!isValidSlug(province) || !isValidSlug(city)) {
      return Promise.reject(
        new ApiError("Slug lokasi tidak valid", "INVALID_INPUT")
      );
    }
    return fetchJson<SpbuCityResponse>(
      `/lokasi/spbu/${province}/${city}.json`,
      spbuCityResponseSchema
    );
  },

  getLpgProvince: (slug: string) =>
    fetchBySlug<LpgProvinceResponse>(
      slug,
      (s) => `/lokasi/lpg/${s}.json`,
      lpgProvinceResponseSchema,
      "Slug lokasi tidak valid"
    ),

  getEvProvince: (slug: string) =>
    fetchBySlug<EvProvinceResponse>(
      slug,
      (s) => `/lokasi/ev/${s}.json`,
      evProvinceResponseSchema,
      "Slug lokasi tidak valid"
    ),

  getBrightCity: (slug: string) =>
    fetchBySlug<BrightCityResponse>(
      slug,
      (s) => `/lokasi/bright/${s}.json`,
      brightCityResponseSchema,
      "Slug lokasi tidak valid"
    ),
};
