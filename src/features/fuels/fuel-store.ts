import { create } from "zustand";
import {
  apiClient,
  ApiError,
  toApiError,
  type ApiErrorCode,
} from "@/api/client";
import { buildChangeFeed } from "@/features/fuels/history-feed";
import type {
  IndexResponse,
  NationalResponse,
  PriceChangeEvent,
  ProvinceResponse,
} from "@/types/fuels/api";

const MAX_RETRY_COUNT = 3;
const RETRY_RESET_MS = 30_000;

/** Module-level timers for retry count reset — not part of Zustand state. */
const retryResetTimers: Record<string, ReturnType<typeof setTimeout>> = {};

/** In-flight requests keyed by retry key, so concurrent callers share one fetch. */
const inFlightRequests = new Map<string, Promise<void>>();

interface FuelState {
  // Index data
  index: IndexResponse | null;
  indexLoading: boolean;
  indexError: ApiError | null;

  // Province data (keyed by slug)
  provinces: Record<string, ProvinceResponse>;
  provinceLoading: Record<string, boolean>;
  provinceError: Record<string, ApiError | null>;

  // National data
  national: NationalResponse | null;
  nationalLoading: boolean;
  nationalError: ApiError | null;

  // History feed data
  historyFeed: PriceChangeEvent[] | null;
  historyFeedLoading: boolean;
  historyFeedError: ApiError | null;
  historyFeedSyncedAt: string | null;
  historyFeedFailures: string[];
  historyFeedFailureDetails: { slug: string; code: ApiErrorCode }[];
  historyFeedTotal: number;

  // Retry tracking per request key
  retryCount: Record<string, number>;

  // Epoch-ms of the last successful fetch, keyed like retryCount
  // ("index", "national", "province:{slug}", "historyFeed"). Lets the UI
  // judge staleness honestly instead of guessing from mount time.
  lastFetchedAt: Record<string, number>;

  // Actions
  fetchIndex: (bypassCache?: boolean, signal?: AbortSignal) => Promise<void>;
  fetchProvince: (
    slug: string,
    bypassCache?: boolean,
    signal?: AbortSignal
  ) => Promise<void>;
  fetchNational: (bypassCache?: boolean, signal?: AbortSignal) => Promise<void>;
  fetchHistoryFeed: (
    bypassCache?: boolean,
    signal?: AbortSignal
  ) => Promise<void>;
  retry: (key: string) => Promise<void>;
}

type StoreSet = (partial: Partial<FuelState>) => void;
type StoreGet = () => FuelState;

/**
 * Parses a request key to determine which fetch to re-invoke.
 * Keys follow the format: "index", "province:{slug}", or "national".
 */
function parseRequestKey(key: string): {
  type: "index" | "province" | "national" | "historyFeed";
  slug?: string;
} {
  if (key === "index") return { type: "index" };
  if (key === "national") return { type: "national" };
  if (key === "historyFeed") return { type: "historyFeed" };
  if (key.startsWith("province:")) {
    return { type: "province", slug: key.slice("province:".length) };
  }
  return { type: "index" };
}

/**
 * Schedules a retry count reset after RETRY_RESET_MS when the max is hit, so a
 * user stranded by transient failures can try again once the window elapses.
 */
function scheduleRetryReset(
  key: string,
  get: StoreGet,
  set: StoreSet,
  delayMs: number = RETRY_RESET_MS
): void {
  clearTimeout(retryResetTimers[key]);
  retryResetTimers[key] = setTimeout(() => {
    const state = get();
    set({ retryCount: { ...state.retryCount, [key]: 0 } });
  }, delayMs);
}

/**
 * Shared fetch orchestration: cache short-circuit, retry-limit gate, loading
 * flag management, success/failure state application, and retry-reset
 * scheduling. Extracting this keeps the three resource fetchers identical in
 * behavior and removes ~3x duplicated control flow.
 *
 * @param key          Retry-tracking key ("index", "national", "province:slug").
 * @param hasCache     Whether cached data exists (skips fetch unless bypassed).
 * @param bypassCache  Force a network fetch even when cached.
 * @param fetcher      Performs the network request.
 * @param onStart      Sets the loading flag(s) and clears prior error.
 * @param onSuccess    Applies fetched data and clears loading/error.
 * @param onError      Applies the error and clears loading.
 */
async function runFetch<T>(
  key: string,
  hasCache: boolean,
  bypassCache: boolean,
  get: StoreGet,
  set: StoreSet,
  fetcher: () => Promise<T>,
  onStart: () => void,
  onSuccess: (data: T) => void,
  onError: (error: ApiError) => void,
  onCancelled: () => void
): Promise<void> {
  if (!bypassCache && hasCache) return;
  if ((get().retryCount[key] ?? 0) >= MAX_RETRY_COUNT) return;

  const existing = inFlightRequests.get(key);
  if (existing) return existing;

  const task = (async () => {
    onStart();

    try {
      const data = await fetcher();
      onSuccess(data);
      set({
        retryCount: { ...get().retryCount, [key]: 0 },
        lastFetchedAt: { ...get().lastFetchedAt, [key]: Date.now() },
      });
    } catch (error) {
      const apiError = toApiError(error);
      if (apiError.code === "CANCELLED") {
        // The caller navigated away on purpose: clear loading and stop.
        // No error state, no retry budget spent.
        onCancelled();
        return;
      }
      const newRetryCount = (get().retryCount[key] ?? 0) + 1;
      onError(apiError);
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

export const useFuelStore = create<FuelState>((set, get) => ({
  // Initial state
  index: null,
  indexLoading: false,
  indexError: null,

  provinces: {},
  provinceLoading: {},
  provinceError: {},

  national: null,
  nationalLoading: false,
  nationalError: null,

  historyFeed: null,
  historyFeedLoading: false,
  historyFeedError: null,
  historyFeedSyncedAt: null,
  historyFeedFailures: [],
  historyFeedFailureDetails: [],
  historyFeedTotal: 0,

  retryCount: {},
  lastFetchedAt: {},

  fetchIndex: (bypassCache = false, signal?: AbortSignal) =>
    runFetch(
      "index",
      get().index !== null,
      bypassCache,
      get,
      set,
      () =>
        signal
          ? apiClient.getIndex({ signal, forceRefresh: bypassCache })
          : apiClient.getIndex({ forceRefresh: bypassCache }),
      () => set({ indexLoading: true, indexError: null }),
      (data) => set({ index: data, indexLoading: false, indexError: null }),
      (error) => set({ indexLoading: false, indexError: error }),
      () => set({ indexLoading: false })
    ),

  fetchProvince: (slug: string, bypassCache = false, signal?: AbortSignal) => {
    const key = `province:${slug}`;

    // Hydrate from already-fetched national data to skip a redundant request.
    if (!bypassCache && !get().provinces[slug]) {
      const fromNational = get().national?.provinces.find(
        (p) => p.province_slug === slug
      );
      if (fromNational) {
        set({
          provinces: { ...get().provinces, [slug]: fromNational },
          lastFetchedAt: {
            ...get().lastFetchedAt,
            [key]: get().lastFetchedAt["national"] ?? Date.now(),
          },
        });
        return Promise.resolve();
      }
    }

    return runFetch(
      key,
      get().provinces[slug] !== undefined,
      bypassCache,
      get,
      set,
      () =>
        signal
          ? apiClient.getProvince(slug, { signal, forceRefresh: bypassCache })
          : apiClient.getProvince(slug, { forceRefresh: bypassCache }),
      () =>
        set({
          provinceLoading: { ...get().provinceLoading, [slug]: true },
          provinceError: { ...get().provinceError, [slug]: null },
        }),
      (data) =>
        set({
          provinces: { ...get().provinces, [slug]: data },
          provinceLoading: { ...get().provinceLoading, [slug]: false },
          provinceError: { ...get().provinceError, [slug]: null },
        }),
      (error) =>
        // Stale data, if any, is already in `provinces[slug]` — leave it.
        set({
          provinceLoading: { ...get().provinceLoading, [slug]: false },
          provinceError: { ...get().provinceError, [slug]: error },
        }),
      () =>
        set({
          provinceLoading: { ...get().provinceLoading, [slug]: false },
        })
    );
  },

  fetchNational: (bypassCache = false, signal?: AbortSignal) =>
    runFetch(
      "national",
      get().national !== null,
      bypassCache,
      get,
      set,
      () =>
        signal
          ? apiClient.getNational({ signal, forceRefresh: bypassCache })
          : apiClient.getNational({ forceRefresh: bypassCache }),
      () => set({ nationalLoading: true, nationalError: null }),
      (data) =>
        set({ national: data, nationalLoading: false, nationalError: null }),
      (error) => set({ nationalLoading: false, nationalError: error }),
      () => set({ nationalLoading: false })
    ),

  fetchHistoryFeed: (bypassCache = false, signal?: AbortSignal) =>
    runFetch(
      "historyFeed",
      get().historyFeed !== null,
      bypassCache,
      get,
      set,
      async () => {
        const options = { signal, forceRefresh: bypassCache };
        // Prefer the aggregate feed: one request instead of index + 40 files.
        // Fall back to per-province loading only when the feed is not deployed
        // yet (404/HTML) or fails validation, never on a plain network error.
        try {
          const feed = await apiClient.getHistoryFeed(options);
          return {
            feed: feed.events,
            syncedAt: feed.synced_at,
            failures: [] as string[],
            failureDetails: [] as { slug: string; code: ApiErrorCode }[],
            total: feed.count,
          };
        } catch (error) {
          const apiError = toApiError(error);
          const feedUnavailable =
            (apiError.code === "HTTP_ERROR" && apiError.status === 404) ||
            apiError.code === "PARSE_ERROR" ||
            apiError.code === "VALIDATION_ERROR";
          if (!feedUnavailable) throw error;
        }

        const index = await apiClient.getHistoryIndex(options);
        const slugs = index.provinsi.map((p) => p.slug);
        const results = await apiClient.getAllHistory(slugs, {
          ...options,
          concurrency: 5,
        });
        const histories: Array<{
          slug: string;
          name: string;
          products: Record<string, import("@/types/fuels/api").HistoryPoint[]>;
        }> = [];
        const failures: string[] = [];
        const failureDetails: { slug: string; code: ApiErrorCode }[] = [];
        for (let i = 0; i < results.length; i++) {
          const result = results[i];
          if (result.status === "fulfilled") {
            histories.push({
              slug: result.value.province_slug,
              name: result.value.province,
              products: result.value.products,
            });
          } else {
            failures.push(result.slug);
            failureDetails.push({
              slug: result.slug,
              code: toApiError(result.reason).code,
            });
          }
        }
        return {
          feed: buildChangeFeed(histories),
          syncedAt: index.synced_at ?? null,
          failures,
          failureDetails,
          total: slugs.length,
        };
      },
      () => set({ historyFeedLoading: true, historyFeedError: null }),
      (data) =>
        set({
          historyFeed: data.feed,
          historyFeedSyncedAt: data.syncedAt,
          historyFeedLoading: false,
          historyFeedError: null,
          historyFeedFailures: data.failures,
          historyFeedFailureDetails: data.failureDetails,
          historyFeedTotal: data.total,
        }),
      (error) => set({ historyFeedLoading: false, historyFeedError: error }),
      () => set({ historyFeedLoading: false })
    ),

  retry: async (key: string) => {
    if ((get().retryCount[key] ?? 0) >= MAX_RETRY_COUNT) return;

    const { type, slug } = parseRequestKey(key);

    switch (type) {
      case "index":
        await get().fetchIndex(true);
        break;
      case "province":
        if (slug) {
          await get().fetchProvince(slug, true);
        }
        break;
      case "national":
        await get().fetchNational(true);
        break;
      case "historyFeed":
        await get().fetchHistoryFeed(true);
        break;
    }
  },
}));
