import { describe, it, expect, beforeEach } from "vitest";
import { screen, fireEvent, act } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import WatchlistPage from "@/features/personal/watchlist/WatchlistPage";
import { useFuelStore } from "@/features/fuels/fuel-store";
import { useWatchlistStore } from "@/features/personal/watchlist/watchlist-store";
import { renderWithI18n } from "@/__tests__/test-utils";

const events = [
  {
    date: "2026-01-15",
    province: "Aceh",
    province_slug: "aceh",
    product: "PERTAMAX",
    old_price: 12000,
    new_price: 12500,
    change_absolute: 500,
    change_percent: 4.17,
  },
  {
    date: "2026-02-01",
    province: "Aceh",
    province_slug: "aceh",
    product: "PERTAMAX",
    old_price: 12500,
    new_price: 13000,
    change_absolute: 500,
    change_percent: 4,
  },
];

function seed() {
  useFuelStore.setState({
    index: {
      api_name: "t",
      version: "v1",
      author: "t",
      github_repository: "t",
      synced_at: "2026-01-01T00:00:00.000Z",
      pertamina_updated_at: null,
      provinsi_count: 1,
      provinsi: {
        aceh: {
          name: "Aceh",
          slug: "aceh",
          path: "v1/provinsi/aceh.json",
          pertamina_updated_at: null,
          synced_at: "2026-01-01T00:00:00.000Z",
          products_count: 1,
          file_size_bytes: 10,
        },
      },
      endpoints: {},
    },
    historyFeed: events,
    historyFeedError: null,
    historyFeedLoading: false,
  });
  useWatchlistStore.setState({
    watches: [],
    lastRemoved: null,
    persistError: false,
  });
  useWatchlistStore.getState().addWatch({
    provinceSlug: "aceh",
    provinceName: "Aceh",
    product: "PERTAMAX",
    baselineDate: "2026-01-10",
  });
}

describe("WatchlistPage (NEW-04)", () => {
  beforeEach(() => {
    localStorage.clear();
    seed();
  });

  it("shows unread events newer than last-seen and mark-read persists", () => {
    renderWithI18n(
      <MemoryRouter>
        <WatchlistPage />
      </MemoryRouter>
    );

    expect(screen.getAllByText("2 perubahan baru").length).toBeGreaterThan(0);

    fireEvent.click(
      screen.getByRole("button", { name: "Tandai sudah dibaca" })
    );

    expect(useWatchlistStore.getState().watches[0].lastReadDate).toBe(
      "2026-02-01"
    );
    expect(
      screen.getByText("Tidak ada perubahan baru sejak terakhir dibaca.")
    ).toBeInTheDocument();
  });

  it("removing a watch is undoable from the store", () => {
    renderWithI18n(
      <MemoryRouter>
        <WatchlistPage />
      </MemoryRouter>
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Berhenti memantau PERTAMAX di Aceh" })
    );
    expect(useWatchlistStore.getState().watches).toHaveLength(0);

    act(() => {
      useWatchlistStore.getState().undoRemove();
    });
    expect(useWatchlistStore.getState().watches).toHaveLength(1);
  });
});
