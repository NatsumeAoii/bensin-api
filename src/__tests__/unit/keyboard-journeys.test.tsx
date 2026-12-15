import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  act,
  cleanup,
  fireEvent,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MapPin } from "lucide-react";
import { renderWithI18n, renderWithProviders } from "@/__tests__/test-utils";
import { DesktopOverflowMenu } from "@/app/OverflowMenu";
import type { NavItem } from "@/app/OverflowMenu";
import { apiClient } from "@/api/client";
import { useFuelStore } from "@/features/fuels/fuel-store";
import { useLocaleStore } from "@/app/stores/locale-store";
import ProvinceDetailPage from "@/features/fuels/pages/ProvinceDetailPage";
import type {
  HistoryFeedResponse,
  HistoryResponse,
  IndexResponse,
  NationalResponse,
  ProvinceResponse,
} from "@/types/fuels/api";

/**
 * TST-07 keyboard journeys (unit half; the location-sheet trap journey
 * runs in Playwright where focus behavior is real): overflow menu
 * arrows/Home/End/Escape with focus return, and the province pager
 * arrow keys with the modifier guard.
 */

const items: NavItem[] = [
  { to: "/harga", label: "nav.prices", icon: MapPin },
  { to: "/nasional", label: "nav.national", icon: MapPin },
  { to: "/perubahan", label: "nav.changes", icon: MapPin },
];

describe("overflow menu keyboard journey", () => {
  beforeEach(() => {
    useLocaleStore.setState({ locale: "id", explicit: false });
    localStorage.clear();
  });

  afterEach(() => cleanup());

  function openMenu() {
    renderWithI18n(
      <MemoryRouter initialEntries={["/"]}>
        <DesktopOverflowMenu items={items} triggerLabel="nav.more" />
      </MemoryRouter>
    );
    const trigger = screen.getByRole("button", { name: /jelajahi/i });
    fireEvent.click(trigger);
    trigger.focus();
    return trigger;
  }

  function menuLinks() {
    return screen.getAllByRole("menuitem");
  }

  it("ArrowDown moves into the menu and cycles with wrapping", () => {
    openMenu();
    fireEvent.keyDown(document, { key: "ArrowDown" });
    expect(document.activeElement).toBe(menuLinks()[0]);
    fireEvent.keyDown(document, { key: "ArrowDown" });
    expect(document.activeElement).toBe(menuLinks()[1]);
    fireEvent.keyDown(document, { key: "ArrowDown" });
    expect(document.activeElement).toBe(menuLinks()[2]);
    fireEvent.keyDown(document, { key: "ArrowDown" });
    expect(document.activeElement).toBe(menuLinks()[0]);
  });

  it("ArrowUp from the first item wraps to the last", () => {
    openMenu();
    fireEvent.keyDown(document, { key: "ArrowDown" });
    fireEvent.keyDown(document, { key: "ArrowUp" });
    expect(document.activeElement).toBe(menuLinks()[2]);
  });

  it("Home and End jump to the first and last items", () => {
    openMenu();
    fireEvent.keyDown(document, { key: "ArrowDown" });
    fireEvent.keyDown(document, { key: "End" });
    expect(document.activeElement).toBe(menuLinks()[2]);
    fireEvent.keyDown(document, { key: "Home" });
    expect(document.activeElement).toBe(menuLinks()[0]);
  });

  it("Escape closes the menu and returns focus to the trigger", () => {
    const trigger = openMenu();
    fireEvent.keyDown(document, { key: "ArrowDown" });
    expect(screen.getByRole("menu")).toBeTruthy();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });
});

describe("province pager arrow keys with modifier guard", () => {
  function readJson<T>(path: string): T {
    return JSON.parse(readFileSync(resolve(process.cwd(), path), "utf8")) as T;
  }

  const index = readJson<IndexResponse>("v1/index.json");
  const national = readJson<NationalResponse>("v1/nasional.json");
  const province = readJson<ProvinceResponse>("v1/provinsi/aceh.json");
  const history = readJson<HistoryResponse>("v1/history/provinsi/aceh.json");
  const feed = readJson<HistoryFeedResponse>("v1/history/feed.json");
  const initialFuel = useFuelStore.getState();

  function Probe() {
    const location = useLocation();
    return <div data-testid="pathname">{location.pathname}</div>;
  }

  function renderDetail() {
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
    vi.spyOn(apiClient, "getHistory").mockResolvedValue(history);
    vi.spyOn(apiClient, "getProvince").mockResolvedValue(province);
    vi.spyOn(apiClient, "getIndex").mockResolvedValue(index);
    vi.spyOn(apiClient, "getNational").mockResolvedValue(national);
    vi.spyOn(apiClient, "getHistoryFeed").mockResolvedValue(feed);
    return renderWithProviders(
      <Routes>
        <Route
          path="/provinsi/:slug"
          element={
            <>
              <Probe />
              <ProvinceDetailPage />
            </>
          }
        />
      </Routes>,
      { initialEntries: ["/provinsi/aceh"] }
    );
  }

  beforeEach(() => {
    renderDetail();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    useFuelStore.setState(initialFuel, true);
  });

  async function awaitPageSettled() {
    await waitFor(() =>
      expect(document.body.textContent).toContain("PERTALITE")
    );
  }

  it("ArrowRight navigates to the next province", async () => {
    await awaitPageSettled();
    fireEvent.keyDown(document, { key: "ArrowRight" });
    await waitFor(() =>
      expect(screen.getByTestId("pathname")).not.toHaveTextContent(
        "/provinsi/aceh"
      )
    );
    await awaitPageSettled();
    await act(async () => {});
  });

  it("Ctrl+ArrowRight does not navigate (browser shortcut guard)", async () => {
    await awaitPageSettled();
    fireEvent.keyDown(document, { key: "ArrowRight", ctrlKey: true });
    fireEvent.keyDown(document, { key: "ArrowRight", metaKey: true });
    // Give any (incorrect) navigation a chance to happen.
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });
    expect(screen.getByTestId("pathname")).toHaveTextContent("/provinsi/aceh");
  });
});
