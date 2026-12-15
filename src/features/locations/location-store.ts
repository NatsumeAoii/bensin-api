import { create } from "zustand";
import { apiClient, ApiError, toApiError } from "@/api/client";
import type {
  BrightCityResponse,
  BrightIndexResponse,
  EvIndexResponse,
  EvProvinceResponse,
  LocationCatalogResponse,
  LocationFamily,
  LocationSummaryResponse,
  LpgIndexResponse,
  LpgProvinceResponse,
  SpbuCityResponse,
  SpbuIndexResponse,
} from "@/types/locations/location";

const MAX_RETRY_COUNT = 3;
const RETRY_RESET_MS = 30_000;

/** Per-family cap for payload caches; least-recently-used entries evict first. */
export const MAX_LOCATION_CACHE_ENTRIES = 20;

/** Module-level timers for retry count reset — not part of Zustand state. */
const retryResetTimers: Record<string, ReturnType<typeof setTimeout>> = {};

/** In-flight requests keyed by fetch key, so concurrent callers share one fetch. */
const inFlightRequests = new Map<string, Promise<void>>();

const emptyIndexLoading: Record<LocationFamily, boolean> = {
  spbu: false,
  lpg: false,
  ev: false,
  bright: false,
};

const emptyIndexError: Record<LocationFamily, ApiError | null> = {
  spbu: null,
  lpg: null,
  ev: null,
  bright: null,
};

type LocationStoreGet = () => LocationState;
type LocationStoreSet = (partial: Partial<LocationState>) => void;

/**
 * Inserts `key` as the most-recently-used entry, evicting oldest entries
 * beyond the cap. Object key order is insertion order, so the first keys
 * are the least recently used.
 */
function touchLru<T>(
  record: Record<string, T>,
  key: string,
  value: T,
  cap: number = MAX_LOCATION_CACHE_ENTRIES
): Record<string, T> {
  const next = { ...record };
  delete next[key];
  next[key] = value;
  const keys = Object.keys(next);
  if (keys.length > cap) {
    for (const staleKey of keys.slice(0, keys.length - cap)) {
      delete next[staleKey];
    }
  }
  return next;
}

/**
 * Mirrors the fuel store: once a key exhausts its retry budget, a timer
 * resets the count after the window (or the server's Retry-After hint) so
 * the user is not stranded by a transient outage.
 */
function scheduleRetryReset(
  key: string,
  get: LocationStoreGet,
  set: LocationStoreSet,
  delayMs: number = RETRY_RESET_MS
): void {
  clearTimeout(retryResetTimers[key]);
  retryResetTimers[key] = setTimeout(() => {
    set({ retryCount: { ...get().retryCount, [key]: 0 } });
  }, delayMs);
}

interface LocationFetchHandlers<T> {
  onStart: () => void;
  onSuccess: (data: T) => void;
  onError: (error: ApiError) => void;
  onCancelled: () => void;
  /** Runs on a cache hit so payload caches can refresh LRU recency. */
  onCacheHit?: () => void;
}

/**
 * Shared fetch orchestration for every location resource (catalog, summary,
 * family indexes, payloads): cache short-circuit, retry-limit gate mirroring
 * the fuel store, in-flight dedup, loading/error bookkeeping via handlers,
 * silent cancellation, and `lastFetchedAt` stamping on success (ST-03/S11).
 */
async function runLocationFetch<T>(
  key: string,
  hasCache: boolean,
  bypassCache: boolean,
  get: LocationStoreGet,
  set: LocationStoreSet,
  fetcher: (signal?: AbortSignal) => Promise<T>,
  handlers: LocationFetchHandlers<T>,
  signal?: AbortSignal
): Promise<void> {
  if (!bypassCache && hasCache) {
    handlers.onCacheHit?.();
    return;
  }
  if ((get().retryCount[key] ?? 0) >= MAX_RETRY_COUNT) return;

  const existing = inFlightRequests.get(key);
  if (existing) return existing;

  const task = (async () => {
    handlers.onStart();

    try {
      const data = await fetcher(signal);
      handlers.onSuccess(data);
      set({
        retryCount: { ...get().retryCount, [key]: 0 },
        lastFetchedAt: { ...get().lastFetchedAt, [key]: Date.now() },
      });
    } catch (error) {
      const apiError = toApiError(error);
      if (apiError.code === "CANCELLED") {
        handlers.onCancelled();
        return;
      }
      const newRetryCount = (get().retryCount[key] ?? 0) + 1;
      handlers.onError(apiError);
      set({ retryCount: { ...get().retryCount, [key]: newRetryCount } });
      if (newRetryCount >= MAX_RETRY_COUNT) {
        scheduleRetryReset(
          key,
          get,
          set,
          apiError.retryAfterMs ?? RETRY_RESET_MS
        );
      }
    }
  })();

  inFlightRequests.set(key, task);
  try {
    await task;
  } finally {
    inFlightRequests.delete(key);
  }
}

interface LocationState {
  catalog: LocationCatalogResponse | null;
  catalogLoading: boolean;
  catalogError: ApiError | null;

  summary: LocationSummaryResponse | null;
  summaryLoading: boolean;
  summaryError: ApiError | null;

  spbuIndex: SpbuIndexResponse | null;
  lpgIndex: LpgIndexResponse | null;
  evIndex: EvIndexResponse | null;
  brightIndex: BrightIndexResponse | null;
  indexLoading: Record<LocationFamily, boolean>;
  indexError: Record<LocationFamily, ApiError | null>;

  spbuCities: Record<string, SpbuCityResponse>;
  lpgProvinces: Record<string, LpgProvinceResponse>;
  evProvinces: Record<string, EvProvinceResponse>;
  brightCities: Record<string, BrightCityResponse>;

  loading: Record<string, boolean>;
  errors: Record<string, ApiError | null>;

  // Retry tracking and freshness per fetch key
  // ("catalog", "summary", "index:{family}", "{family}:{slug}").
  retryCount: Record<string, number>;
  lastFetchedAt: Record<string, number>;

  fetchCatalog: (bypassCache?: boolean, signal?: AbortSignal) => Promise<void>;
  fetchSummary: (bypassCache?: boolean, signal?: AbortSignal) => Promise<void>;
  fetchIndex: (
    family: LocationFamily,
    bypassCache?: boolean,
    signal?: AbortSignal
  ) => Promise<void>;
  fetchSpbuCity: (
    province: string,
    city: string,
    bypassCache?: boolean,
    signal?: AbortSignal
  ) => Promise<void>;
  fetchLpgProvince: (
    slug: string,
    bypassCache?: boolean,
    signal?: AbortSignal
  ) => Promise<void>;
  fetchEvProvince: (
    slug: string,
    bypassCache?: boolean,
    signal?: AbortSignal
  ) => Promise<void>;
  fetchBrightCity: (
    slug: string,
    bypassCache?: boolean,
    signal?: AbortSignal
  ) => Promise<void>;
}

export const useLocationStore = create<LocationState>((set, get) => ({
  catalog: null,
  catalogLoading: false,
  catalogError: null,

  summary: null,
  summaryLoading: false,
  summaryError: null,

  spbuIndex: null,
  lpgIndex: null,
  evIndex: null,
  brightIndex: null,
  indexLoading: { ...emptyIndexLoading },
  indexError: { ...emptyIndexError },

  spbuCities: {},
  lpgProvinces: {},
  evProvinces: {},
  brightCities: {},

  loading: {},
  errors: {},

  retryCount: {},
  lastFetchedAt: {},

  fetchCatalog: (bypassCache = false, signal?: AbortSignal) =>
    runLocationFetch(
      "catalog",
      get().catalog !== null,
      bypassCache,
      get,
      set,
      (sig) =>
        apiClient.getLocationCatalog({
          signal: sig,
          forceRefresh: bypassCache,
        }),
      {
        onStart: () => set({ catalogLoading: true, catalogError: null }),
        onSuccess: (data) =>
          set({ catalog: data, catalogLoading: false, catalogError: null }),
        onError: (error) => set({ catalogLoading: false, catalogError: error }),
        onCancelled: () => set({ catalogLoading: false }),
      },
      signal
    ),

  fetchSummary: (bypassCache = false, signal?: AbortSignal) =>
    runLocationFetch(
      "summary",
      get().summary !== null,
      bypassCache,
      get,
      set,
      (sig) =>
        apiClient.getLocationSummary({
          signal: sig,
          forceRefresh: bypassCache,
        }),
      {
        onStart: () => set({ summaryLoading: true, summaryError: null }),
        onSuccess: (data) =>
          set({ summary: data, summaryLoading: false, summaryError: null }),
        onError: (error) => set({ summaryLoading: false, summaryError: error }),
        onCancelled: () => set({ summaryLoading: false }),
      },
      signal
    ),

  fetchIndex: (family, bypassCache = false, signal?: AbortSignal) => {
    const key = `index:${family}`;
    const existing =
      family === "spbu"
        ? get().spbuIndex
        : family === "lpg"
          ? get().lpgIndex
          : family === "ev"
            ? get().evIndex
            : get().brightIndex;

    const handlers = {
      onStart: () =>
        set({
          indexLoading: { ...get().indexLoading, [family]: true },
          indexError: { ...get().indexError, [family]: null },
        }),
      onError: (error: ApiError) =>
        set({
          indexLoading: { ...get().indexLoading, [family]: false },
          indexError: { ...get().indexError, [family]: error },
        }),
      onCancelled: () =>
        set({
          indexLoading: { ...get().indexLoading, [family]: false },
        }),
    };

    switch (family) {
      case "spbu":
        return runLocationFetch(
          key,
          existing !== null,
          bypassCache,
          get,
          set,
          (sig) =>
            apiClient.getSpbuIndex({ signal: sig, forceRefresh: bypassCache }),
          {
            ...handlers,
            onSuccess: (data) =>
              set({
                spbuIndex: data,
                indexLoading: { ...get().indexLoading, spbu: false },
                indexError: { ...get().indexError, spbu: null },
              }),
          },
          signal
        );
      case "lpg":
        return runLocationFetch(
          key,
          existing !== null,
          bypassCache,
          get,
          set,
          (sig) =>
            apiClient.getLpgIndex({ signal: sig, forceRefresh: bypassCache }),
          {
            ...handlers,
            onSuccess: (data) =>
              set({
                lpgIndex: data,
                indexLoading: { ...get().indexLoading, lpg: false },
                indexError: { ...get().indexError, lpg: null },
              }),
          },
          signal
        );
      case "ev":
        return runLocationFetch(
          key,
          existing !== null,
          bypassCache,
          get,
          set,
          (sig) =>
            apiClient.getEvIndex({ signal: sig, forceRefresh: bypassCache }),
          {
            ...handlers,
            onSuccess: (data) =>
              set({
                evIndex: data,
                indexLoading: { ...get().indexLoading, ev: false },
                indexError: { ...get().indexError, ev: null },
              }),
          },
          signal
        );
      case "bright":
        return runLocationFetch(
          key,
          existing !== null,
          bypassCache,
          get,
          set,
          (sig) =>
            apiClient.getBrightIndex({
              signal: sig,
              forceRefresh: bypassCache,
            }),
          {
            ...handlers,
            onSuccess: (data) =>
              set({
                brightIndex: data,
                indexLoading: { ...get().indexLoading, bright: false },
                indexError: { ...get().indexError, bright: null },
              }),
          },
          signal
        );
    }
  },

  fetchSpbuCity: (
    province,
    city,
    bypassCache = false,
    signal?: AbortSignal
  ) => {
    const key = `spbu:${province}/${city}`;
    return runLocationFetch(
      key,
      get().spbuCities[key] !== undefined,
      bypassCache,
      get,
      set,
      (sig) =>
        apiClient.getSpbuCity(province, city, {
          signal: sig,
          forceRefresh: bypassCache,
        }),
      {
        onStart: () =>
          set({
            loading: { ...get().loading, [key]: true },
            errors: { ...get().errors, [key]: null },
          }),
        onSuccess: (data) => {
          set({
            loading: { ...get().loading, [key]: false },
            errors: { ...get().errors, [key]: null },
            spbuCities: touchLru(get().spbuCities, key, data),
          });
        },
        onError: (error) =>
          set({
            loading: { ...get().loading, [key]: false },
            errors: { ...get().errors, [key]: error },
          }),
        onCancelled: () => set({ loading: { ...get().loading, [key]: false } }),
        onCacheHit: () => {
          const cached = get().spbuCities[key];
          if (cached !== undefined) {
            set({ spbuCities: touchLru(get().spbuCities, key, cached) });
          }
        },
      },
      signal
    );
  },

  fetchLpgProvince: (slug, bypassCache = false, signal?: AbortSignal) => {
    const key = `lpg:${slug}`;
    return runLocationFetch(
      key,
      get().lpgProvinces[key] !== undefined,
      bypassCache,
      get,
      set,
      (sig) =>
        apiClient.getLpgProvince(slug, {
          signal: sig,
          forceRefresh: bypassCache,
        }),
      {
        onStart: () =>
          set({
            loading: { ...get().loading, [key]: true },
            errors: { ...get().errors, [key]: null },
          }),
        onSuccess: (data) => {
          set({
            loading: { ...get().loading, [key]: false },
            errors: { ...get().errors, [key]: null },
            lpgProvinces: touchLru(get().lpgProvinces, key, data),
          });
        },
        onError: (error) =>
          set({
            loading: { ...get().loading, [key]: false },
            errors: { ...get().errors, [key]: error },
          }),
        onCancelled: () => set({ loading: { ...get().loading, [key]: false } }),
        onCacheHit: () => {
          const cached = get().lpgProvinces[key];
          if (cached !== undefined) {
            set({ lpgProvinces: touchLru(get().lpgProvinces, key, cached) });
          }
        },
      },
      signal
    );
  },

  fetchEvProvince: (slug, bypassCache = false, signal?: AbortSignal) => {
    const key = `ev:${slug}`;
    return runLocationFetch(
      key,
      get().evProvinces[key] !== undefined,
      bypassCache,
      get,
      set,
      (sig) =>
        apiClient.getEvProvince(slug, {
          signal: sig,
          forceRefresh: bypassCache,
        }),
      {
        onStart: () =>
          set({
            loading: { ...get().loading, [key]: true },
            errors: { ...get().errors, [key]: null },
          }),
        onSuccess: (data) => {
          set({
            loading: { ...get().loading, [key]: false },
            errors: { ...get().errors, [key]: null },
            evProvinces: touchLru(get().evProvinces, key, data),
          });
        },
        onError: (error) =>
          set({
            loading: { ...get().loading, [key]: false },
            errors: { ...get().errors, [key]: error },
          }),
        onCancelled: () => set({ loading: { ...get().loading, [key]: false } }),
        onCacheHit: () => {
          const cached = get().evProvinces[key];
          if (cached !== undefined) {
            set({ evProvinces: touchLru(get().evProvinces, key, cached) });
          }
        },
      },
      signal
    );
  },

  fetchBrightCity: (slug, bypassCache = false, signal?: AbortSignal) => {
    const key = `bright:${slug}`;
    return runLocationFetch(
      key,
      get().brightCities[key] !== undefined,
      bypassCache,
      get,
      set,
      (sig) =>
        apiClient.getBrightCity(slug, {
          signal: sig,
          forceRefresh: bypassCache,
        }),
      {
        onStart: () =>
          set({
            loading: { ...get().loading, [key]: true },
            errors: { ...get().errors, [key]: null },
          }),
        onSuccess: (data) => {
          set({
            loading: { ...get().loading, [key]: false },
            errors: { ...get().errors, [key]: null },
            brightCities: touchLru(get().brightCities, key, data),
          });
        },
        onError: (error) =>
          set({
            loading: { ...get().loading, [key]: false },
            errors: { ...get().errors, [key]: error },
          }),
        onCancelled: () => set({ loading: { ...get().loading, [key]: false } }),
        onCacheHit: () => {
          const cached = get().brightCities[key];
          if (cached !== undefined) {
            set({ brightCities: touchLru(get().brightCities, key, cached) });
          }
        },
      },
      signal
    );
  },
}));
