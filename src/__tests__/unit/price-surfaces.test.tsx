import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { I18nProvider } from "@/i18n";
import { apiClient } from "@/api/client";
import { useFuelStore } from "@/features/fuels/fuel-store";
import { useLocationStore } from "@/features/locations/location-store";
import { resetAllStores } from "@/__tests__/test-utils";
import type {
  HistoryFeedResponse,
  HistoryResponse,
  IndexResponse,
  NationalResponse,
  ProvinceResponse,
} from "@/types/fuels/api";
import type {
  LocationCatalogResponse,
  LocationSummaryResponse,
} from "@/types/locations/location";
import OverviewPage from "@/features/fuels/pages/OverviewPage";
import PriceMatrixPage from "@/features/fuels/pages/PriceMatrixPage";
import ProvinceListPage from "@/features/fuels/pages/ProvinceListPage";
import ProvinceDetailPage from "@/features/fuels/pages/ProvinceDetailPage";
import NationalPage from "@/features/fuels/pages/NationalPage";
import RankingPage from "@/features/fuels/pages/RankingPage";
import ProductPage from "@/features/fuels/pages/ProductPage";
import { PriceCard } from "@/features/fuels/components/PriceCard";
import { PriceGrid } from "@/features/fuels/components/PriceGrid";
import { RegionGroup } from "@/features/fuels/components/RegionGroup";
import { NotePanel } from "@/components/shared/NotePanel";
import { StatCard } from "@/components/shared/StatCard";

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

function seedStores() {
  localStorage.clear();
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

beforeEach(() => {
  seedStores();
  vi.spyOn(apiClient, "getHistory").mockResolvedValue(history);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  resetAllStores({ clearStorage: true });
});

describe("PG-01 overview price sections", () => {
  it("shows the cheapest-vs-average hero, freshness rows and recent changes", async () => {
    const { container } = renderRoute("/", "/", <OverviewPage />);
    await waitFor(() => {
      expect(container.textContent).toContain("Termurah vs rata-rata nasional");
    });
    expect(container.textContent).toContain("Kebaruan data");
    expect(container.textContent).toContain("Perubahan terakhir");
    expect(container.textContent).toContain("Sejak kunjungan terakhir");
    // Hero links into the ranking for its reference product.
    const rankingLink = screen.getByRole("link", { name: /Lihat peringkat/ });
    expect(rankingLink.getAttribute("href")).toContain("/peringkat?product=");
  });
});

describe("PG-02 province list url state", () => {
  it("restores query and grouping from the URL and announces the count", async () => {
    const { container } = renderRoute(
      "/provinsi?q=aceh&group=region",
      "/provinsi",
      <ProvinceListPage />
    );
    await waitFor(() => {
      expect(container.textContent).toContain("Menampilkan 1 dari 40 provinsi");
    });
    expect(container.textContent).toContain("Sumatera");
  });
});

describe("PG-03 province detail affordances", () => {
  it("shows the arrow-key hint and the sticky mobile action bar", async () => {
    const { container } = renderRoute(
      "/provinsi/aceh",
      "/provinsi/:slug",
      <ProvinceDetailPage />
    );
    await waitFor(() => {
      expect(container.textContent).toContain("PERTALITE");
    });
    expect(container.textContent).toContain("Tekan ← atau →");
    expect(screen.getByRole("group", { name: "Aksi provinsi" })).toBeTruthy();
    // Cards carry previous-event direction text when the feed has events.
    expect(container.textContent).toContain("dari rata-rata nasional");
  });
});

describe("PG-04 price matrix controls", () => {
  it("filters by product and missing bucket from the URL with one aria-sort", async () => {
    const { container } = renderRoute(
      "/harga?product=PERTAMAX&availability=missing&sort=price-asc",
      "/harga",
      <PriceMatrixPage />
    );
    await waitFor(() => {
      expect(container.textContent).toContain("Harga BBM Indonesia");
    });
    const sortedHeaders = container.querySelectorAll("th[aria-sort]");
    expect(sortedHeaders).toHaveLength(1);
    expect(container.querySelector("caption")?.textContent).toContain(
      "1 produk terpilih"
    );
    expect(container.textContent).toContain("dari 40 provinsi ditampilkan");
    // Coverage tooltip trigger is present and labelled.
    expect(
      screen.getByRole("button", { name: "Penjelasan cakupan produk" })
    ).toBeTruthy();
  });
});

describe("PG-05 national buckets and comparison", () => {
  it("splits availability into available / unavailable / missing buckets that sum to the total", async () => {
    const { container } = renderRoute(
      "/nasional",
      "/nasional",
      <NationalPage />
    );
    await waitFor(() => {
      expect(container.textContent).toContain("Perbandingan Nasional");
    });
    const group = screen.getByRole("group", { name: "Filter ketersediaan" });
    const buttons = Array.from(group.querySelectorAll("button"));
    const counts = buttons.map((button) =>
      Number(button.textContent?.match(/(\d+)$/)?.[1] ?? -1)
    );
    expect(counts).toHaveLength(4);
    expect(counts[0]).toBe(national.provinces.length);
    expect(counts[1] + counts[2] + counts[3]).toBe(counts[0]);
    // The missing bucket is a real, separate pill.
    expect(buttons.map((b) => b.textContent)).toContainEqual(
      expect.stringContaining("Tidak ada data")
    );
  });

  it("renders comparison min/max highlights and a diff column for selected provinces", async () => {
    const { container } = renderRoute(
      "/nasional?product=PERTALITE&provinces=aceh,riau",
      "/nasional",
      <NationalPage />
    );
    await waitFor(() => {
      expect(container.textContent).toContain("Hasil perbandingan");
    });
    // One remove control per selected province in the chips row, plus one
    // per comparison result row.
    expect(
      screen.getAllByRole("button", { name: /Hapus .* dari perbandingan/ })
        .length
    ).toBeGreaterThanOrEqual(2);
    expect(container.textContent).toContain("Selisih vs rata-rata");
  });
});

describe("PG-12 rankings page", () => {
  it("ranks provinces for the URL product with average and spread stats", async () => {
    const { container } = renderRoute(
      "/peringkat?product=PERTAMAX",
      "/peringkat",
      <RankingPage />
    );
    await waitFor(() => {
      expect(container.textContent).toContain("Peringkat harga");
    });
    expect(container.textContent).toContain("Termurah");
    expect(container.textContent).toContain("Termahal");
    expect(container.textContent).toContain("Rentang");
    expect(container.textContent).toContain("Prov. Aceh");
    const productLink = container.querySelector('a[href="/produk/pertamax"]');
    expect(productLink).not.toBeNull();
  });
});

describe("PG-13 product page", () => {
  it("renders range, extremes, availability and history summary for a known slug", async () => {
    const { container } = renderRoute(
      "/produk/pertamax",
      "/produk/:slug",
      <ProductPage />
    );
    await waitFor(() => {
      expect(container.textContent).toContain("Harga PERTAMAX");
    });
    expect(container.textContent).toContain("Rentang nasional");
    expect(container.textContent).toContain("Ringkasan perubahan");
    expect(container.textContent).toContain("Prov. Aceh");
  });

  it("renders a real not-found state with product links for an unknown slug", async () => {
    const { container } = renderRoute(
      "/produk/bensin-fiktif",
      "/produk/:slug",
      <ProductPage />
    );
    await waitFor(() => {
      expect(container.textContent).toContain("Produk tidak ditemukan");
    });
    expect(
      container.querySelector('a[href="/produk/pertalite"]')
    ).not.toBeNull();
  });
});

describe("CMPX-19/20/21 components", () => {
  it("PriceCard states delta direction, national delta and subsidised badge in text", () => {
    render(
      <I18nProvider>
        <PriceCard
          product={{
            product: "PERTALITE",
            price_rupiah: 10000,
            availability: "available",
          }}
          previousPrice={9000}
          nationalAverage={11000}
        />
      </I18nProvider>
    );
    expect(screen.getByText(/Naik Rp 1\.000/)).toBeTruthy();
    // formatPercent already appends %, so the template must not add another.
    expect(document.body.textContent).not.toContain("%%");
    expect(screen.getByText(/dari rata-rata nasional/)).toBeTruthy();
    expect(screen.getByText("Bersubsidi")).toBeTruthy();
    expect(screen.getByText("Tersedia")).toBeTruthy();
  });

  it("NotePanel collapsible toggles with aria-expanded", () => {
    render(
      <I18nProvider>
        <NotePanel title="Catatan panjang" collapsible>
          <p>Isi catatan yang panjang.</p>
        </NotePanel>
      </I18nProvider>
    );
    const toggle = screen.getByRole("button", { name: /Catatan panjang/ });
    const bodyId = toggle.getAttribute("aria-controls");
    const body = document.getElementById(bodyId ?? "");
    // jsdom matchMedia reports no match, so it starts collapsed on mobile sizing.
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(body?.hidden).toBe(true);
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(body?.hidden).toBe(false);
  });

  it("PriceGrid renders skeleton loading and empty variants without products", () => {
    const { container, rerender } = render(
      <I18nProvider>
        <PriceGrid products={[]} loading />
      </I18nProvider>
    );
    expect(container.querySelector("[aria-busy='true']")).not.toBeNull();
    rerender(
      <I18nProvider>
        <PriceGrid products={[]} emptyLabel="Belum ada harga" />
      </I18nProvider>
    );
    expect(container.textContent).toContain("Belum ada harga");
  });

  it("RegionGroup shows per-region counts and toggles with aria-expanded", () => {
    const makeProvince = (
      slug: string,
      price: number | null
    ): ProvinceResponse => ({
      province: slug,
      province_slug: slug,
      pertamina_updated_at: null,
      synced_at: "2026-01-01T00:00:00Z",
      products: [
        {
          product: "PERTALITE",
          price_rupiah: price,
          availability: price === null ? "unavailable" : "available",
        },
      ],
    });
    render(
      <I18nProvider>
        <MemoryRouter>
          <RegionGroup
            name="Sumatera"
            provinces={[
              makeProvince("aceh", 10000),
              makeProvince("riau", null),
            ]}
            product="PERTALITE"
            lowestPrice={10000}
            highestPrice={10000}
          />
        </MemoryRouter>
      </I18nProvider>
    );
    expect(screen.getByText(/2 provinsi · 1 tersedia/)).toBeTruthy();
    const toggle = screen.getByRole("button", { name: /Sumatera/ });
    const expandedBefore = toggle.getAttribute("aria-expanded");
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe(
      expandedBefore === "true" ? "false" : "true"
    );
  });

  it("StatCard renders delta text and a definition tooltip trigger", () => {
    render(
      <I18nProvider>
        <StatCard
          label="Cakupan"
          value="40"
          foot="provinsi"
          delta={{ text: "+Rp 150 (+1,2%)", direction: "up" }}
          definition="Jumlah provinsi yang menjual produk ini."
        />
      </I18nProvider>
    );
    expect(screen.getByText("+Rp 150 (+1,2%)")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Penjelasan: Cakupan" })
    ).toBeTruthy();
  });
});
