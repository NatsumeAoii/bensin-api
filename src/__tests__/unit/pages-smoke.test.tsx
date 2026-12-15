import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { I18nProvider } from "@/i18n";
import { apiClient } from "@/api/client";
import { useFuelStore } from "@/features/fuels/fuel-store";
import { useLocationStore } from "@/features/locations/location-store";
import type {
  HistoryFeedResponse,
  HistoryResponse,
  IndexResponse,
  NationalResponse,
  ProvinceResponse,
} from "@/types/fuels/api";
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
} from "@/types/locations/location";
import OverviewPage from "@/features/fuels/pages/OverviewPage";
import FuelsOverviewPage from "@/features/fuels/pages/FuelsOverviewPage";
import PriceMatrixPage from "@/features/fuels/pages/PriceMatrixPage";
import ProvinceListPage from "@/features/fuels/pages/ProvinceListPage";
import ProvinceDetailPage from "@/features/fuels/pages/ProvinceDetailPage";
import NationalPage from "@/features/fuels/pages/NationalPage";
import PriceChangePage from "@/features/fuels/pages/PriceChangePage";
import LocationOverviewPage from "@/features/locations/pages/LocationOverviewPage";
import LocationFamilyPage from "@/features/locations/pages/LocationFamilyPage";
import LocationSpbuProvincePage from "@/features/locations/pages/LocationSpbuProvincePage";
import LocationRecordsPage from "@/features/locations/pages/LocationRecordsPage";
import NotFoundPage from "@/pages/NotFoundPage";

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(resolve(process.cwd(), path), "utf8")) as T;
}

const index = readJson<IndexResponse>("v1/index.json");
const national = readJson<NationalResponse>("v1/nasional.json");
const province = readJson<ProvinceResponse>("v1/provinsi/aceh.json");
const history = readJson<HistoryResponse>("v1/history/provinsi/aceh.json");
const feed = readJson<HistoryFeedResponse>("v1/history/feed.json");

const catalog = readJson<LocationCatalogResponse>("public/lokasi/catalog.json");
const summary = readJson<LocationSummaryResponse>(
  "public/lokasi/ringkasan.json"
);
const spbuIndex = readJson<SpbuIndexResponse>("public/lokasi/spbu-index.json");
const lpgIndex = readJson<LpgIndexResponse>("public/lokasi/lpg-index.json");
const evIndex = readJson<EvIndexResponse>("public/lokasi/ev-index.json");
const brightIndex = readJson<BrightIndexResponse>(
  "public/lokasi/bright-index.json"
);

const spbuProvince = Object.keys(spbuIndex.provinces)[0];
const spbuCity = Object.keys(spbuIndex.provinces[spbuProvince].cities)[0];
const spbuPayload = readJson<SpbuCityResponse>(
  `public/lokasi/spbu/${spbuProvince}/${spbuCity}.json`
);
const lpgProvince = Object.keys(lpgIndex.provinces)[0];
const lpgPayload = readJson<LpgProvinceResponse>(
  `public/lokasi/lpg/${lpgProvince}.json`
);
const evProvince = Object.keys(evIndex.provinces)[0];
const evPayload = readJson<EvProvinceResponse>(
  `public/lokasi/ev/${evProvince}.json`
);
const brightCity = Object.keys(brightIndex.cities)[0];
const brightPayload = readJson<BrightCityResponse>(
  `public/lokasi/bright/${brightCity}.json`
);

const initialFuel = useFuelStore.getState();
const initialLocation = useLocationStore.getState();

function seedStores() {
  useFuelStore.setState({
    index,
    indexLoading: false,
    indexError: null,
    national,
    nationalLoading: false,
    nationalError: null,
    provinces: { aceh: province },
    provinceLoading: { aceh: false },
    provinceError: { aceh: null },
    historyFeed: feed.events,
    historyFeedSyncedAt: feed.synced_at,
    historyFeedLoading: false,
    historyFeedError: null,
    historyFeedFailures: [],
    historyFeedTotal: feed.count,
    retryCount: {},
  });
  useLocationStore.setState({
    catalog,
    catalogLoading: false,
    catalogError: null,
    summary,
    summaryLoading: false,
    summaryError: null,
    spbuIndex,
    lpgIndex,
    evIndex,
    brightIndex,
    indexLoading: { spbu: false, lpg: false, ev: false, bright: false },
    indexError: { spbu: null, lpg: null, ev: null, bright: null },
    spbuCities: { [`spbu:${spbuProvince}/${spbuCity}`]: spbuPayload },
    lpgProvinces: { [`lpg:${lpgProvince}`]: lpgPayload },
    evProvinces: { [`ev:${evProvince}`]: evPayload },
    brightCities: { [`bright:${brightCity}`]: brightPayload },
    loading: {},
    errors: {},
  });
}

function renderRoute(path: string, pattern: string, element: ReactElement) {
  return render(
    <I18nProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path={pattern} element={element} />
        </Routes>
      </MemoryRouter>
    </I18nProvider>
  );
}

async function expectHeading(container: HTMLElement) {
  await waitFor(() => {
    expect(container.querySelector("h1")).not.toBeNull();
  });
}

beforeEach(() => {
  seedStores();
  vi.spyOn(apiClient, "getHistory").mockResolvedValue(history);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  useFuelStore.setState(initialFuel, true);
  useLocationStore.setState(initialLocation, true);
});

describe("page smoke coverage", () => {
  it("renders the overview page", async () => {
    const { container } = renderRoute("/", "/", <OverviewPage />);
    await expectHeading(container);
    await waitFor(() => {
      expect(container.textContent).toContain("SPBU");
    });
  });

  it("renders the fuels overview page", async () => {
    const { container } = renderRoute(
      "/bahan-bakar",
      "/bahan-bakar",
      <FuelsOverviewPage />
    );
    await expectHeading(container);
    await waitFor(() => {
      expect(container.textContent).toContain("Jelajahi BBM");
    });
  });

  it("renders the price matrix page", async () => {
    const { container } = renderRoute("/harga", "/harga", <PriceMatrixPage />);
    await expectHeading(container);
    await waitFor(() => {
      expect(container.textContent).toContain("Aceh");
    });
  });

  it("renders the province list page", async () => {
    const { container } = renderRoute(
      "/provinsi",
      "/provinsi",
      <ProvinceListPage />
    );
    await expectHeading(container);
    await waitFor(() => {
      expect(container.textContent).toContain("Aceh");
    });
  });

  it("renders a direct province detail link with the pager and history", async () => {
    const { container } = renderRoute(
      "/provinsi/aceh",
      "/provinsi/:slug",
      <ProvinceDetailPage />
    );
    await expectHeading(container);
    await waitFor(() => {
      expect(container.textContent).toContain("PERTALITE");
    });
    // The pager is available on a direct link because the page fetches the
    // index itself (M6).
    expect(container.textContent).toContain("3 / 40");
  });

  it("renders the national comparison page", async () => {
    const { container } = renderRoute(
      "/nasional",
      "/nasional",
      <NationalPage />
    );
    await expectHeading(container);
    await waitFor(() => {
      expect(container.textContent).toContain("Aceh");
    });
  });

  it("renders the aggregate price-change feed", async () => {
    const { container } = renderRoute(
      "/perubahan",
      "/perubahan",
      <PriceChangePage />
    );
    await expectHeading(container);
    await waitFor(() => {
      expect(container.textContent).toContain("Sumatera Utara");
    });
  });

  it("renders the location overview page", async () => {
    const { container } = renderRoute(
      "/lokasi",
      "/lokasi",
      <LocationOverviewPage />
    );
    await expectHeading(container);
    await waitFor(() => {
      expect(container.textContent).toContain("EV Charging");
    });
  });

  it.each([
    ["spbu", "/lokasi/spbu"],
    ["lpg", "/lokasi/lpg"],
    ["ev", "/lokasi/ev"],
    ["bright", "/lokasi/bright"],
  ])("renders the %s family index", async (family, path) => {
    const { container } = renderRoute(
      path,
      "/lokasi/:family",
      <LocationFamilyPage />
    );
    await expectHeading(container);
    await waitFor(() => {
      expect(container.textContent).toBeTruthy();
      expect(family).toBeTruthy();
    });
  });

  it("renders the SPBU province page", async () => {
    const { container } = renderRoute(
      `/lokasi/spbu/${spbuProvince}`,
      "/lokasi/spbu/:province",
      <LocationSpbuProvincePage />
    );
    await expectHeading(container);
    await waitFor(() => {
      expect(container.textContent).toContain(
        spbuIndex.provinces[spbuProvince].name
      );
    });
  });

  it("renders the SPBU city records page", async () => {
    const { container } = renderRoute(
      `/lokasi/spbu/${spbuProvince}/${spbuCity}`,
      "/lokasi/spbu/:province/:city",
      <LocationRecordsPage />
    );
    await expectHeading(container);
    await waitFor(() => {
      expect(container.textContent).toContain("SPBU");
    });
  });

  it.each([
    ["lpg", lpgProvince, lpgPayload.province],
    ["ev", evProvince, evPayload.province],
    ["bright", brightCity, brightPayload.city],
  ])("renders %s records for one slug", async (family, slug, place) => {
    const { container } = renderRoute(
      `/lokasi/${family}/${slug}`,
      "/lokasi/:family/:slug",
      <LocationRecordsPage />
    );
    await expectHeading(container);
    await waitFor(() => {
      expect(container.textContent).toContain(place);
    });
  });

  it("renders the not-found page", async () => {
    const { container } = render(
      <I18nProvider>
        <MemoryRouter>
          <NotFoundPage />
        </MemoryRouter>
      </I18nProvider>
    );
    await expectHeading(container);
  });
});
