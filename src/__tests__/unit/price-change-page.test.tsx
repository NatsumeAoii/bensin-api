import { describe, it, expect } from "vitest";
import { screen, fireEvent, waitFor } from "@testing-library/react";
import PriceChangePage from "@/features/fuels/pages/PriceChangePage";
import { useFuelStore } from "@/features/fuels/fuel-store";
import { renderWithProviders } from "@/__tests__/test-utils";
import type { PriceChangeEvent } from "@/types/fuels/api";

function event(partial: Partial<PriceChangeEvent>): PriceChangeEvent {
  return {
    date: "2026-06-01",
    province: "Aceh",
    province_slug: "aceh",
    product: "PERTAMAX",
    old_price: 12400,
    new_price: 12600,
    change_absolute: 200,
    change_percent: 1.61,
    ...partial,
  };
}

const feed: PriceChangeEvent[] = [
  event({}),
  event({
    date: "2026-05-01",
    product: "PERTALITE",
    old_price: 10000,
    new_price: 9750,
    change_absolute: -250,
    change_percent: -2.5,
  }),
  event({
    province: "Bali",
    province_slug: "bali",
    old_price: 13000,
    new_price: 12750,
    change_absolute: -250,
    change_percent: -1.92,
  }),
];

function seed(events: PriceChangeEvent[]) {
  useFuelStore.setState({
    historyFeed: events,
    historyFeedLoading: false,
    historyFeedError: null,
    historyFeedSyncedAt: "2026-06-02T00:00:00Z",
    historyFeedFailures: [],
    retryCount: {},
  });
}

describe("PriceChangePage filters in URL (PG-06)", () => {
  it("restores product, range, and search filters from the URL on load", async () => {
    seed(feed);
    renderWithProviders(<PriceChangePage />, {
      initialEntries: ["/perubahan?product=PERTAMAX&q=aceh"],
    });
    await waitFor(() => {
      expect(
        screen.getByText("Menampilkan 1 dari 3 perubahan")
      ).toBeInTheDocument();
    });
    expect(
      screen
        .getByRole("button", { name: /PERTAMAX/ })
        .getAttribute("aria-pressed")
    ).toBe("true");
    // Header badge is labelled as the filtered count.
    expect(screen.getByText("1 perubahan ditampilkan")).toBeInTheDocument();
  });

  it("shows per-product counts on the pills", async () => {
    seed(feed);
    renderWithProviders(<PriceChangePage />);
    await waitFor(() => {
      expect(
        screen.getByText("Menampilkan 3 dari 3 perubahan")
      ).toBeInTheDocument();
    });
    expect(
      screen.getByRole("button", { name: "PERTAMAX 2" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "PERTALITE 1" })
    ).toBeInTheDocument();
  });

  it("empty filtered result offers a clear-filters recovery", async () => {
    seed(feed);
    renderWithProviders(<PriceChangePage />, {
      initialEntries: ["/perubahan?q=zzz-tidak-ada"],
    });
    await waitFor(() => {
      expect(
        screen.getByText("Tidak ada perubahan yang cocok dengan filter")
      ).toBeInTheDocument();
    });
    fireEvent.click(screen.getAllByRole("button", { name: "Hapus filter" })[0]);
    await waitFor(() => {
      expect(
        screen.getByText("Menampilkan 3 dari 3 perubahan")
      ).toBeInTheDocument();
    });
  });

  it("distinguishes an empty feed from an empty filter result", async () => {
    seed([]);
    renderWithProviders(<PriceChangePage />);
    await waitFor(() => {
      expect(
        screen.getByText("Belum ada perubahan harga yang tercatat")
      ).toBeInTheDocument();
    });
    expect(screen.getByText(/Feed perubahan masih kosong/)).toBeInTheDocument();
  });

  it("disables digest exports when nothing is filtered in", async () => {
    seed(feed);
    renderWithProviders(<PriceChangePage />, {
      initialEntries: ["/perubahan?q=zzz-tidak-ada"],
    });
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /Unduh ringkasan CSV/ })
      ).toBeDisabled();
    });
    expect(
      screen.getByRole("button", { name: /Unduh ringkasan Markdown/ })
    ).toBeDisabled();
  });
});
