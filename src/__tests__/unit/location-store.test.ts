import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/api/client";
import { useLocationStore } from "@/features/locations/location-store";
import type {
  BrightCityResponse,
  EvProvinceResponse,
  LocationCatalogResponse,
  LocationSummaryResponse,
  LpgProvinceResponse,
  SpbuCityResponse,
  SpbuIndexResponse,
} from "@/types/locations/location";

vi.mock("@/api/client", async () => {
  const actual =
    await vi.importActual<typeof import("@/api/client")>("@/api/client");
  return {
    ...actual,
    apiClient: {
      getLocationCatalog: vi.fn(),
      getLocationSummary: vi.fn(),
      getSpbuIndex: vi.fn(),
      getLpgIndex: vi.fn(),
      getEvIndex: vi.fn(),
      getBrightIndex: vi.fn(),
      getSpbuCity: vi.fn(),
      getLpgProvince: vi.fn(),
      getEvProvince: vi.fn(),
      getBrightCity: vi.fn(),
    },
  };
});

import { apiClient } from "@/api/client";

const catalog: LocationCatalogResponse = {
  version: "v1",
  sections: [],
  families: [],
};
const summary: LocationSummaryResponse = {
  prices: {
    provinces: 1,
    products: 1,
    source_status: "fresh",
    pertamina_updated_at: "2026-07-01T00:00:00Z",
    synced_at: "2026-07-01T00:00:00Z",
    history_provinces: 1,
    history_points: 2,
  },
  totals: { spbu: 1, lpg: 1, ev: 1, bright: 1, outlets: 4 },
  ev: { spklu: 1, spbklu: 0, provinces: 1 },
  provinces: { spbu: 1, lpg: 1, ev: 1 },
  cities: { bright: 1 },
  validation: { source: "test", checks: [], all_ok: true },
  excluded: {},
};

const spbuIndex: SpbuIndexResponse = {
  family: "spbu",
  total: 1,
  province_count: 1,
  provinces: {
    aceh: {
      name: "Aceh",
      province_slug: "aceh",
      count: 1,
      cities: {
        "banda-aceh": { name: "Banda Aceh", count: 1 },
      },
    },
  },
};

const spbuCity: SpbuCityResponse = {
  family: "spbu",
  province: "Aceh",
  province_slug: "aceh",
  city: "Banda Aceh",
  city_slug: "banda-aceh",
  count: 1,
  outlets: [{ id: "14231450", address: "Jl. Test" }],
};

const lpgProvince: LpgProvinceResponse = {
  family: "lpg",
  province: "Aceh",
  province_slug: "aceh",
  count: 1,
  agent_count: 1,
  outlet_count: 0,
  locations: [
    {
      id: "1",
      name: "Agen Test",
      city: "Banda Aceh",
      type: "Agen",
      address: null,
    },
  ],
} as LpgProvinceResponse;

const evProvince: EvProvinceResponse = {
  family: "ev",
  province: "Aceh",
  province_slug: "aceh",
  count: 1,
  spklu_count: 1,
  spbklu_count: 0,
  outlets: [
    {
      id: "3110202",
      address: "Jl. Test",
      city: "Banda Aceh",
      spklu: true,
      spbklu: false,
      spklu_brand: "Ultra Fast Charging",
      spbklu_brand: null,
    },
  ],
};

const brightCity: BrightCityResponse = {
  family: "bright",
  city: "Surabaya",
  city_slug: "surabaya",
  count: 1,
  stores: 1,
  cafes: 0,
  outlets: [
    {
      id: 1,
      kind: "store",
      name: "Bright Test",
      city: "Surabaya",
      address: "Jl. Test",
    },
  ],
};

const initial = useLocationStore.getState();

beforeEach(() => {
  useLocationStore.setState(initial, true);
  vi.resetAllMocks();
});

describe("location store", () => {
  it("loads and caches the catalog", async () => {
    vi.mocked(apiClient.getLocationCatalog).mockResolvedValueOnce(catalog);

    await useLocationStore.getState().fetchCatalog();
    await useLocationStore.getState().fetchCatalog();

    expect(useLocationStore.getState().catalog).toEqual(catalog);
    expect(apiClient.getLocationCatalog).toHaveBeenCalledOnce();
  });

  it("records a catalog error without throwing", async () => {
    const error = new ApiError("NETWORK_ERROR");
    vi.mocked(apiClient.getLocationCatalog).mockRejectedValueOnce(error);

    await useLocationStore.getState().fetchCatalog();

    expect(useLocationStore.getState().catalogError).toEqual(error);
    expect(useLocationStore.getState().catalogLoading).toBe(false);
  });

  it("loads the summary and each family index", async () => {
    vi.mocked(apiClient.getLocationSummary).mockResolvedValueOnce(summary);
    vi.mocked(apiClient.getSpbuIndex).mockResolvedValueOnce(spbuIndex);
    vi.mocked(apiClient.getLpgIndex).mockResolvedValueOnce({
      family: "lpg",
      total: 0,
      province_count: 0,
      provinces: {},
    });
    vi.mocked(apiClient.getEvIndex).mockResolvedValueOnce({
      family: "ev",
      total: 0,
      spklu_total: 0,
      spbklu_total: 0,
      province_count: 0,
      provinces: {},
    });
    vi.mocked(apiClient.getBrightIndex).mockResolvedValueOnce({
      family: "bright",
      total: 0,
      city_count: 0,
      cities: {},
    });

    const store = useLocationStore.getState();
    await store.fetchSummary();
    await store.fetchIndex("spbu");
    await store.fetchIndex("lpg");
    await store.fetchIndex("ev");
    await store.fetchIndex("bright");

    const state = useLocationStore.getState();
    expect(state.summary).toEqual(summary);
    expect(state.spbuIndex).toEqual(spbuIndex);
    expect(state.lpgIndex?.family).toBe("lpg");
    expect(state.evIndex?.family).toBe("ev");
    expect(state.brightIndex?.family).toBe("bright");
  });

  it("fetches SPBU city payloads once and reuses the cache", async () => {
    vi.mocked(apiClient.getSpbuCity).mockResolvedValueOnce(spbuCity);

    await useLocationStore.getState().fetchSpbuCity("aceh", "banda-aceh");
    await useLocationStore.getState().fetchSpbuCity("aceh", "banda-aceh");

    expect(
      useLocationStore.getState().spbuCities["spbu:aceh/banda-aceh"]
    ).toEqual(spbuCity);
    expect(apiClient.getSpbuCity).toHaveBeenCalledOnce();
  });

  it("shares one in-flight request across concurrent family fetchers", async () => {
    let resolveRequest!: (value: EvProvinceResponse) => void;
    vi.mocked(apiClient.getEvProvince).mockImplementation(
      () =>
        new Promise<EvProvinceResponse>((resolve) => {
          resolveRequest = resolve;
        })
    );

    const first = useLocationStore.getState().fetchEvProvince("aceh");
    const second = useLocationStore.getState().fetchEvProvince("aceh");

    expect(apiClient.getEvProvince).toHaveBeenCalledOnce();
    resolveRequest(evProvince);
    await Promise.all([first, second]);
    expect(useLocationStore.getState().evProvinces["ev:aceh"]).toEqual(
      evProvince
    );
  });

  it("stores a typed error when a payload fetch fails", async () => {
    const error = new ApiError("TIMEOUT");
    vi.mocked(apiClient.getLpgProvince).mockRejectedValueOnce(error);

    await useLocationStore.getState().fetchLpgProvince("aceh");

    const state = useLocationStore.getState();
    expect(state.errors["lpg:aceh"]).toEqual(error);
    expect(state.loading["lpg:aceh"]).toBe(false);
  });

  it("stamps lastFetchedAt per key on success (ST-03)", async () => {
    vi.mocked(apiClient.getLocationCatalog).mockResolvedValueOnce(catalog);
    vi.mocked(apiClient.getSpbuIndex).mockResolvedValueOnce(spbuIndex);
    vi.mocked(apiClient.getSpbuCity).mockResolvedValueOnce(spbuCity);

    await useLocationStore.getState().fetchCatalog();
    await useLocationStore.getState().fetchIndex("spbu");
    await useLocationStore.getState().fetchSpbuCity("aceh", "banda-aceh");

    const stamps = useLocationStore.getState().lastFetchedAt;
    expect(stamps["catalog"]).toBeTypeOf("number");
    expect(stamps["index:spbu"]).toBeTypeOf("number");
    expect(stamps["spbu:aceh/banda-aceh"]).toBeTypeOf("number");
  });

  it("bounds per-family payload caches with LRU eviction (ST-03)", async () => {
    vi.mocked(apiClient.getBrightCity).mockImplementation((slug: string) =>
      Promise.resolve({ ...brightCity, city_slug: slug })
    );

    const slugs = Array.from({ length: 21 }, (_, i) => `city-${i}`);
    for (const slug of slugs) {
      await useLocationStore.getState().fetchBrightCity(slug);
    }

    let cache = useLocationStore.getState().brightCities;
    expect(Object.keys(cache)).toHaveLength(20);
    expect(cache["bright:city-0"]).toBeUndefined();
    expect(cache["bright:city-20"]).toBeDefined();

    // Touching city-1 (cache hit) makes it most-recently-used.
    await useLocationStore.getState().fetchBrightCity("city-1");
    await useLocationStore.getState().fetchBrightCity("city-21");

    cache = useLocationStore.getState().brightCities;
    expect(Object.keys(cache)).toHaveLength(20);
    expect(cache["bright:city-1"]).toBeDefined();
    expect(cache["bright:city-2"]).toBeUndefined();
  });

  it("stops after 3 failures and re-enables after the reset window (ST-03)", async () => {
    vi.useFakeTimers();
    try {
      const error = new ApiError("NETWORK_ERROR");
      vi.mocked(apiClient.getLpgProvince).mockRejectedValue(error);

      await useLocationStore.getState().fetchLpgProvince("aceh");
      await useLocationStore.getState().fetchLpgProvince("aceh");
      await useLocationStore.getState().fetchLpgProvince("aceh");
      expect(apiClient.getLpgProvince).toHaveBeenCalledTimes(3);
      expect(useLocationStore.getState().retryCount["lpg:aceh"]).toBe(3);

      await useLocationStore.getState().fetchLpgProvince("aceh", true);
      expect(apiClient.getLpgProvince).toHaveBeenCalledTimes(3);

      await vi.advanceTimersByTimeAsync(30_000);
      expect(useLocationStore.getState().retryCount["lpg:aceh"]).toBe(0);

      vi.mocked(apiClient.getLpgProvince).mockResolvedValueOnce(lpgProvince);
      await useLocationStore.getState().fetchLpgProvince("aceh", true);
      expect(apiClient.getLpgProvince).toHaveBeenCalledTimes(4);
      expect(useLocationStore.getState().lpgProvinces["lpg:aceh"]).toEqual(
        lpgProvince
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it("swallows CANCELLED silently without spending retry budget (UT-01)", async () => {
    vi.mocked(apiClient.getEvProvince).mockRejectedValueOnce(
      new ApiError("CANCELLED")
    );

    await useLocationStore.getState().fetchEvProvince("aceh");

    const state = useLocationStore.getState();
    expect(state.errors["ev:aceh"] ?? null).toBeNull();
    expect(state.loading["ev:aceh"]).toBe(false);
    expect(state.retryCount["ev:aceh"] ?? 0).toBe(0);
  });

  it("threads an AbortSignal to the client (ST-03 abort wiring)", async () => {
    const controller = new AbortController();
    vi.mocked(apiClient.getSpbuCity).mockResolvedValueOnce(spbuCity);

    await useLocationStore
      .getState()
      .fetchSpbuCity("aceh", "banda-aceh", false, controller.signal);

    expect(apiClient.getSpbuCity).toHaveBeenCalledWith(
      "aceh",
      "banda-aceh",
      expect.objectContaining({ signal: controller.signal })
    );
  });

  it("fetches Bright and LPG payloads into their caches", async () => {
    vi.mocked(apiClient.getLpgProvince).mockResolvedValueOnce(lpgProvince);
    vi.mocked(apiClient.getBrightCity).mockResolvedValueOnce(brightCity);

    await useLocationStore.getState().fetchLpgProvince("aceh");
    await useLocationStore.getState().fetchBrightCity("surabaya");

    expect(useLocationStore.getState().lpgProvinces["lpg:aceh"]).toEqual(
      lpgProvince
    );
    expect(useLocationStore.getState().brightCities["bright:surabaya"]).toEqual(
      brightCity
    );
  });
});
