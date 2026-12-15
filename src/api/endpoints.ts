/**
 * Typed endpoint getters over `./transport` (API-02/API-06/API-09).
 * Every getter accepts `ApiRequestOptions` — slug getters included, they
 * previously dropped the caller's signal — and supplies its per-family
 * cache freshness (prices 60 s, locations 5 min). Explicit store
 * retry/refresh passes `{ forceRefresh: true }` so the client cache never
 * swallows a user refresh.
 */
import type { ZodType } from "zod";
import { ApiError } from "./errors";
import { CACHE_STALE_TIMES, fetchJson } from "./transport";
import type { ApiRequestOptions } from "./transport";
import { getAllHistory } from "./bulk-history";
import type { HistoryResponse, ProvinceResponse } from "../types/fuels/api";
import type {
  BrightCityResponse,
  EvProvinceResponse,
  LpgProvinceResponse,
  SpbuCityResponse,
} from "../types/locations/location";
import {
  historyFeedResponseSchema,
  historyIndexResponseSchema,
  historyResponseSchema,
  indexResponseSchema,
  nationalResponseSchema,
  provinceResponseSchema,
} from "../types/fuels/schemas";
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
} from "../types/locations/location-schemas";
import { isValidSlug } from "../utils/slug";

export type {
  GetAllHistoryOptions,
  HistoryProgress,
  HistorySettlement,
} from "./bulk-history";

function price<T>(
  path: string,
  schema: ZodType<T>,
  options?: ApiRequestOptions
): Promise<T> {
  return fetchJson(path, schema, {
    staleTimeMs: CACHE_STALE_TIMES.price,
    ...options,
  });
}

function location<T>(
  path: string,
  schema: ZodType<T>,
  options?: ApiRequestOptions
): Promise<T> {
  return fetchJson(path, schema, {
    staleTimeMs: CACHE_STALE_TIMES.location,
    ...options,
  });
}

/**
 * Slug guard at the client boundary: a malformed slug becomes a typed
 * rejection, never a network request. Returned as a rejected promise so
 * callers can rely on `.catch`/`await` uniformly.
 */
function fetchBySlug<T>(
  slug: string,
  buildPath: (slug: string) => string,
  schema: ZodType<T>,
  options: ApiRequestOptions | undefined,
  fetcher: (
    path: string,
    schema: ZodType<T>,
    options?: ApiRequestOptions
  ) => Promise<T>
): Promise<T> {
  if (!isValidSlug(slug)) return Promise.reject(new ApiError("INVALID_INPUT"));
  return fetcher(buildPath(slug), schema, options);
}

const getHistory = (slug: string, options?: ApiRequestOptions) =>
  fetchBySlug<HistoryResponse>(
    slug,
    (s) => `/v1/history/provinsi/${s}.json`,
    historyResponseSchema,
    options,
    price
  );

export const apiClient = {
  getIndex: (options?: ApiRequestOptions) =>
    price("/v1/index.json", indexResponseSchema, options),

  getProvince: (slug: string, options?: ApiRequestOptions) =>
    fetchBySlug<ProvinceResponse>(
      slug,
      (s) => `/v1/provinsi/${s}.json`,
      provinceResponseSchema,
      options,
      price
    ),

  getNational: (options?: ApiRequestOptions) =>
    price("/v1/nasional.json", nationalResponseSchema, options),

  getHistory,

  getHistoryIndex: (options?: ApiRequestOptions) =>
    price("/v1/history/index.json", historyIndexResponseSchema, options),

  getHistoryFeed: (options?: ApiRequestOptions) =>
    price("/v1/history/feed.json", historyFeedResponseSchema, options),

  getAllHistory: (
    slugs: string[],
    optionsOrConcurrency?: Parameters<typeof getAllHistory>[2],
    maybeOptions?: Parameters<typeof getAllHistory>[3]
  ) => getAllHistory(slugs, getHistory, optionsOrConcurrency, maybeOptions),

  getLocationCatalog: (options?: ApiRequestOptions) =>
    location("/lokasi/catalog.json", locationCatalogSchema, options),

  getLocationSummary: (options?: ApiRequestOptions) =>
    location("/lokasi/ringkasan.json", locationSummarySchema, options),

  getSpbuIndex: (options?: ApiRequestOptions) =>
    location("/lokasi/spbu-index.json", spbuIndexSchema, options),

  getLpgIndex: (options?: ApiRequestOptions) =>
    location("/lokasi/lpg-index.json", lpgIndexSchema, options),

  getEvIndex: (options?: ApiRequestOptions) =>
    location("/lokasi/ev-index.json", evIndexSchema, options),

  getBrightIndex: (options?: ApiRequestOptions) =>
    location("/lokasi/bright-index.json", brightIndexSchema, options),

  getSpbuCity: (
    province: string,
    city: string,
    options?: ApiRequestOptions
  ) => {
    if (!isValidSlug(province) || !isValidSlug(city)) {
      return Promise.reject(new ApiError("INVALID_INPUT"));
    }
    return location<SpbuCityResponse>(
      `/lokasi/spbu/${province}/${city}.json`,
      spbuCityResponseSchema,
      options
    );
  },

  getLpgProvince: (slug: string, options?: ApiRequestOptions) =>
    fetchBySlug<LpgProvinceResponse>(
      slug,
      (s) => `/lokasi/lpg/${s}.json`,
      lpgProvinceResponseSchema,
      options,
      location
    ),

  getEvProvince: (slug: string, options?: ApiRequestOptions) =>
    fetchBySlug<EvProvinceResponse>(
      slug,
      (s) => `/lokasi/ev/${s}.json`,
      evProvinceResponseSchema,
      options,
      location
    ),

  getBrightCity: (slug: string, options?: ApiRequestOptions) =>
    fetchBySlug<BrightCityResponse>(
      slug,
      (s) => `/lokasi/bright/${s}.json`,
      brightCityResponseSchema,
      options,
      location
    ),
};
