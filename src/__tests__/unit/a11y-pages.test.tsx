import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { ReactElement } from "react";
import { act, cleanup, render, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithI18n } from "@/__tests__/test-utils";
import "@/__tests__/test-utils"; // registers toHaveNoAxeViolations
import { apiClient } from "@/api/client";
import { useFuelStore } from "@/features/fuels/fuel-store";
import PriceMatrixPage from "@/features/fuels/pages/PriceMatrixPage";
import ProvinceDetailPage from "@/features/fuels/pages/ProvinceDetailPage";
import PriceChangePage from "@/features/fuels/pages/PriceChangePage";
import type {
  HistoryFeedResponse,
  HistoryResponse,
  IndexResponse,
  NationalResponse,
  ProvinceResponse,
} from "@/types/fuels/api";

/**
 * TST-02 unit half of the axe gate: the three main price surfaces must
 * have zero serious/critical axe violations in jsdom. The browser half
 * (real layout, contrast, focus order, location sheet, trust pages)
 * runs in e2e/a11y.spec.ts with @axe-core/playwright.
 *
 * Pages render inside a <main> landmark, mirroring Layout composition
 * in production, so the axe `region` rule judges the page itself.
 */

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(resolve(process.cwd(), path), "utf8")) as T;
}

const index = readJson<IndexResponse>("v1/index.json");
const national = readJson<NationalResponse>("v1/nasional.json");
const province = readJson<ProvinceResponse>("v1/provinsi/aceh.json");
const history = readJson<HistoryResponse>("v1/history/provinsi/aceh.json");
const feed = readJson<HistoryFeedResponse>("v1/history/feed.json");
const initialFuel = useFuelStore.getState();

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
  });
}

function renderPage(path: string, pattern: string, element: ReactElement) {
  return renderWithI18n(
    <MemoryRouter initialEntries={[path]}>
      <main>
        <Routes>
          <Route path={pattern} element={element} />
        </Routes>
      </main>
    </MemoryRouter>
  );
}

async function awaitSettled(container: HTMLElement, text: string) {
  await waitFor(() => expect(container.querySelector("h1")).not.toBeNull());
  await waitFor(() => expect(container.textContent).toContain(text));
  // Flush debounced announcers inside act() so their timers do not fire
  // during the (unwrapped) axe run and trip the console.error gate.
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 350));
  });
}

beforeEach(() => {
  seedStores();
  vi.spyOn(apiClient, "getHistory").mockResolvedValue(history);
  vi.spyOn(apiClient, "getProvince").mockResolvedValue(province);
  vi.spyOn(apiClient, "getIndex").mockResolvedValue(index);
  vi.spyOn(apiClient, "getNational").mockResolvedValue(national);
  vi.spyOn(apiClient, "getHistoryFeed").mockResolvedValue(feed);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  useFuelStore.setState(initialFuel, true);
});

describe("axe gate self-test", () => {
  // TST-02 done gate: a deliberately broken label must fail the matcher,
  // proving the gate is alive rather than vacuous. (A nameless button is
  // used because label-in-name needs layout, which jsdom cannot provide;
  // the browser gate in e2e/a11y.spec.ts covers that rule.)
  it("fails on a nameless button", async () => {
    const { container } = render(
      <button type="button">
        <svg aria-hidden="true">
          <circle />
        </svg>
      </button>
    );
    let caught: unknown = null;
    try {
      await expect(container).toHaveNoAxeViolations();
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Error);
    expect(String(caught)).toContain("axe violations");
    cleanup();
  });
});

describe("axe gate: price surfaces (jsdom)", { timeout: 30_000 }, () => {
  it("price matrix page has no serious/critical violations", async () => {
    const { container } = renderPage("/harga", "/harga", <PriceMatrixPage />);
    await awaitSettled(container, "Aceh");
    await expect(container).toHaveNoAxeViolations();
  });

  it("province detail page has no serious/critical violations", async () => {
    const { container } = renderPage(
      "/provinsi/aceh",
      "/provinsi/:slug",
      <ProvinceDetailPage />
    );
    await awaitSettled(container, "PERTALITE");
    await expect(container).toHaveNoAxeViolations();
  });

  it("price changes page has no serious/critical violations", async () => {
    const { container } = renderPage(
      "/perubahan",
      "/perubahan",
      <PriceChangePage />
    );
    await awaitSettled(container, "Sumatera Utara");
    await expect(container).toHaveNoAxeViolations();
  });
});
