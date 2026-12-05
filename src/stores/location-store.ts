import { create } from "zustand";
import { apiClient, ApiError } from "@/api/client";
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
} from "@/types/location";

function toApiError(error: unknown): ApiError {
  return error instanceof ApiError
    ? error
    : new ApiError("Gagal memuat data", "NETWORK_ERROR");
}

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
 * Shared payload fetch orchestration for the four location families: cache
 * short-circuit, in-flight guard, loading/error bookkeeping, and success
 * application. Keeps the family fetchers identical in behavior (L11).
 */
async function runLocationFetch<T>(
  key: string,
  hasCache: boolean,
  bypassCache: boolean,
  get: LocationStoreGet,
  set: LocationStoreSet,
  fetcher: () => Promise<T>,
  onSuccess: (data: T) => void
): Promise<void> {
  if (!bypassCache && hasCache) return;
  if (get().loading[key]) return;

  set({
    loading: { ...get().loading, [key]: true },
    errors: { ...get().errors, [key]: null },
  });

  try {
    const data = await fetcher();
    set({
      loading: { ...get().loading, [key]: false },
      errors: { ...get().errors, [key]: null },
    });
    onSuccess(data);
  } catch (error) {
    set({
      loading: { ...get().loading, [key]: false },
      errors: { ...get().errors, [key]: toApiError(error) },
    });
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

  fetchCatalog: (bypassCache?: boolean) => Promise<void>;
  fetchSummary: (bypassCache?: boolean) => Promise<void>;
  fetchIndex: (family: LocationFamily, bypassCache?: boolean) => Promise<void>;
  fetchSpbuCity: (
    province: string,
    city: string,
    bypassCache?: boolean
  ) => Promise<void>;
  fetchLpgProvince: (slug: string, bypassCache?: boolean) => Promise<void>;
  fetchEvProvince: (slug: string, bypassCache?: boolean) => Promise<void>;
  fetchBrightCity: (slug: string, bypassCache?: boolean) => Promise<void>;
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

  fetchCatalog: async (bypassCache = false) => {
    if (!bypassCache && get().catalog) return;
    if (get().catalogLoading) return;

    set({ catalogLoading: true, catalogError: null });
    try {
      const data = await apiClient.getLocationCatalog();
      set({ catalog: data, catalogLoading: false, catalogError: null });
    } catch (error) {
      set({ catalogLoading: false, catalogError: toApiError(error) });
    }
  },

  fetchSummary: async (bypassCache = false) => {
    if (!bypassCache && get().summary) return;
    if (get().summaryLoading) return;

    set({ summaryLoading: true, summaryError: null });
    try {
      const data = await apiClient.getLocationSummary();
      set({ summary: data, summaryLoading: false, summaryError: null });
    } catch (error) {
      set({ summaryLoading: false, summaryError: toApiError(error) });
    }
  },

  fetchIndex: async (family, bypassCache = false) => {
    const existing =
      family === "spbu"
        ? get().spbuIndex
        : family === "lpg"
          ? get().lpgIndex
          : family === "ev"
            ? get().evIndex
            : get().brightIndex;

    if (!bypassCache && existing) return;
    if (get().indexLoading[family]) return;

    set({
      indexLoading: { ...get().indexLoading, [family]: true },
      indexError: { ...get().indexError, [family]: null },
    });

    try {
      switch (family) {
        case "spbu": {
          const data = await apiClient.getSpbuIndex();
          set({
            spbuIndex: data,
            indexLoading: { ...get().indexLoading, spbu: false },
            indexError: { ...get().indexError, spbu: null },
          });
          break;
        }
        case "lpg": {
          const data = await apiClient.getLpgIndex();
          set({
            lpgIndex: data,
            indexLoading: { ...get().indexLoading, lpg: false },
            indexError: { ...get().indexError, lpg: null },
          });
          break;
        }
        case "ev": {
          const data = await apiClient.getEvIndex();
          set({
            evIndex: data,
            indexLoading: { ...get().indexLoading, ev: false },
            indexError: { ...get().indexError, ev: null },
          });
          break;
        }
        case "bright": {
          const data = await apiClient.getBrightIndex();
          set({
            brightIndex: data,
            indexLoading: { ...get().indexLoading, bright: false },
            indexError: { ...get().indexError, bright: null },
          });
          break;
        }
      }
    } catch (error) {
      set({
        indexLoading: { ...get().indexLoading, [family]: false },
        indexError: { ...get().indexError, [family]: toApiError(error) },
      });
    }
  },

  fetchSpbuCity: (province, city, bypassCache = false) => {
    const key = `spbu:${province}/${city}`;
    return runLocationFetch(
      key,
      get().spbuCities[key] !== undefined,
      bypassCache,
      get,
      set,
      () => apiClient.getSpbuCity(province, city),
      (data) => set({ spbuCities: { ...get().spbuCities, [key]: data } })
    );
  },

  fetchLpgProvince: (slug, bypassCache = false) => {
    const key = `lpg:${slug}`;
    return runLocationFetch(
      key,
      get().lpgProvinces[key] !== undefined,
      bypassCache,
      get,
      set,
      () => apiClient.getLpgProvince(slug),
      (data) => set({ lpgProvinces: { ...get().lpgProvinces, [key]: data } })
    );
  },

  fetchEvProvince: (slug, bypassCache = false) => {
    const key = `ev:${slug}`;
    return runLocationFetch(
      key,
      get().evProvinces[key] !== undefined,
      bypassCache,
      get,
      set,
      () => apiClient.getEvProvince(slug),
      (data) => set({ evProvinces: { ...get().evProvinces, [key]: data } })
    );
  },

  fetchBrightCity: (slug, bypassCache = false) => {
    const key = `bright:${slug}`;
    return runLocationFetch(
      key,
      get().brightCities[key] !== undefined,
      bypassCache,
      get,
      set,
      () => apiClient.getBrightCity(slug),
      (data) => set({ brightCities: { ...get().brightCities, [key]: data } })
    );
  },
}));
