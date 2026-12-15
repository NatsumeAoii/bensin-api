import { describe, it, expect, vi, afterEach } from "vitest";
import { screen, waitFor, fireEvent } from "@testing-library/react";

import { PriceHistoryChart } from "@/features/fuels/components/PriceHistoryChart";
import { filterByRange } from "@/features/fuels/history-range";
import { apiClient, ApiError } from "@/api/client";
import { exportToCsv } from "@/utils/csv-export";
import type { HistoryPoint, HistoryResponse } from "@/types/fuels/api";
import { renderWithI18n } from "@/__tests__/test-utils";

vi.mock("@/utils/csv-export", () => ({ exportToCsv: vi.fn() }));

// ---------------------------------------------------------------------------
// filterByRange — range slicing with carry-in point
// ---------------------------------------------------------------------------

describe("filterByRange", () => {
  const now = new Date("2026-06-07T00:00:00Z");

  const points: HistoryPoint[] = [
    { date: "2026-01-01", price_rupiah: 12000 },
    { date: "2026-03-01", price_rupiah: 12500 },
    { date: "2026-06-01", price_rupiah: 12600 },
  ];

  it("returns all points when range is null (all-time)", () => {
    expect(filterByRange(points, null, now)).toEqual(points);
  });

  it("returns empty array for empty input", () => {
    expect(filterByRange([], 30, now)).toEqual([]);
  });

  it("keeps the last point before the window as a carry-in", () => {
    // 30-day window from 2026-06-07 → cutoff 2026-05-08.
    // Only the 2026-06-01 point is inside; 2026-03-01 should carry in so the
    // step line starts at the correct price.
    const result = filterByRange(points, 30, now);
    expect(result).toEqual([
      { date: "2026-03-01", price_rupiah: 12500 },
      { date: "2026-06-01", price_rupiah: 12600 },
    ]);
  });

  it("includes all points within a wide window without duplicate carry", () => {
    const result = filterByRange(points, 365, now);
    expect(result).toEqual(points);
  });

  it("skips points with unparseable dates", () => {
    const withBad: HistoryPoint[] = [
      { date: "not-a-date", price_rupiah: 999 },
      { date: "2026-06-01", price_rupiah: 12600 },
    ];
    expect(filterByRange(withBad, 30, now)).toEqual([
      { date: "2026-06-01", price_rupiah: 12600 },
    ]);
  });
});

// ---------------------------------------------------------------------------
// PriceHistoryChart — states
// ---------------------------------------------------------------------------

describe("PriceHistoryChart", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const sample: HistoryResponse = {
    province: "Prov. Aceh",
    province_slug: "aceh",
    products: {
      PERTAMAX: [
        { date: "2026-05-01", price_rupiah: 12400 },
        { date: "2026-06-01", price_rupiah: 12600 },
      ],
    },
  };

  it("renders the chart when history loads", async () => {
    vi.spyOn(apiClient, "getHistory").mockResolvedValue(sample);

    renderWithI18n(<PriceHistoryChart slug="aceh" />);

    await waitFor(() => {
      expect(screen.getByText("Riwayat Harga")).toBeInTheDocument();
    });
    expect(
      screen.getByRole("group", { name: /Grafik riwayat harga/ })
    ).toBeInTheDocument();
  });

  it("shows the empty state when no products exist", async () => {
    vi.spyOn(apiClient, "getHistory").mockResolvedValue({
      province: "Prov. Aceh",
      province_slug: "aceh",
      products: {},
    });

    renderWithI18n(<PriceHistoryChart slug="aceh" />);

    await waitFor(() => {
      expect(
        screen.getByText(/Riwayat harga belum tersedia/)
      ).toBeInTheDocument();
    });
  });

  it("treats a 404 as empty (history not yet generated)", async () => {
    vi.spyOn(apiClient, "getHistory").mockRejectedValue(
      new ApiError("HTTP_ERROR", { status: 404 })
    );

    renderWithI18n(<PriceHistoryChart slug="aceh" />);

    await waitFor(() => {
      expect(
        screen.getByText(/Riwayat harga belum tersedia/)
      ).toBeInTheDocument();
    });
  });

  const multiSample: HistoryResponse = {
    province: "Prov. Aceh",
    province_slug: "aceh",
    products: {
      PERTAMAX: [
        { date: "2026-05-01", price_rupiah: 12400 },
        { date: "2026-06-01", price_rupiah: 12600 },
      ],
      PERTALITE: [
        { date: "2026-05-01", price_rupiah: 10000 },
        { date: "2026-05-15", price_rupiah: 9750 },
        { date: "2026-06-01", price_rupiah: 9750 },
      ],
      DEXLITE: [
        { date: "2026-05-01", price_rupiah: 14000 },
        { date: "2026-06-01", price_rupiah: 14250 },
      ],
      BIOSOLAR: [
        { date: "2026-05-01", price_rupiah: 6800 },
        { date: "2026-06-01", price_rupiah: 6800 },
      ],
    },
  };

  it("describes every selected series in stats and the long description (CMPX-33)", async () => {
    vi.spyOn(apiClient, "getHistory").mockResolvedValue(multiSample);
    const { container } = renderWithI18n(<PriceHistoryChart slug="aceh" />);

    await waitFor(() => {
      expect(screen.getByText(/PERTAMAX ·/)).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: "PERTALITE" }));
    await waitFor(() => {
      expect(screen.getByText(/PERTALITE ·/)).toBeInTheDocument();
    });
    // Per-series summary lines reconcile with each series' own points.
    expect(container.textContent).toContain("vs awal");
    const figcaption = container.querySelector("figcaption");
    expect(figcaption?.textContent).toContain("PERTAMAX:");
    expect(figcaption?.textContent).toContain("PERTALITE:");
    expect(figcaption?.textContent).toContain("terendah");
    // The accessible table opening covers both selected series.
    fireEvent.click(
      screen.getByRole("button", { name: /Tampilkan data dalam tabel/ })
    );
    const caption = container.querySelector("caption");
    expect(caption?.textContent).toContain("PERTAMAX");
    expect(caption?.textContent).toContain("PERTALITE");
  });

  it("announces the 3-product cap instead of silently swapping (CMPX-33)", async () => {
    vi.spyOn(apiClient, "getHistory").mockResolvedValue(multiSample);
    renderWithI18n(<PriceHistoryChart slug="aceh" />);

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "PERTALITE" })
      ).toBeInTheDocument();
    });
    // Default selection is PERTAMAX; add two more, then a fourth.
    fireEvent.click(screen.getByRole("button", { name: "PERTALITE" }));
    fireEvent.click(screen.getByRole("button", { name: "DEXLITE" }));
    fireEvent.click(screen.getByRole("button", { name: "BIOSOLAR" }));

    const status = await screen.findByRole("status");
    expect(status.textContent).toContain("Maksimum 3");
    expect(status.textContent).toContain("BIOSOLAR");
    expect(status.textContent).toContain("PERTAMAX"); // the replaced product
    expect(screen.getByText(/3\/3 produk dipilih/)).toBeInTheDocument();
    expect(
      screen
        .getByRole("button", { name: "PERTAMAX" })
        .getAttribute("aria-pressed")
    ).toBe("false");
    expect(
      screen
        .getByRole("button", { name: "BIOSOLAR" })
        .getAttribute("aria-pressed")
    ).toBe("true");
  });

  it("exports one CSV with a product column for all selected series (S01/S02)", async () => {
    vi.spyOn(apiClient, "getHistory").mockResolvedValue(multiSample);
    renderWithI18n(<PriceHistoryChart slug="aceh" />);

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "PERTALITE" })
      ).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: "PERTALITE" }));
    fireEvent.click(screen.getByRole("button", { name: /Unduh CSV/ }));

    expect(exportToCsv).toHaveBeenCalledTimes(1);
    const [filename, headers, rows] = vi.mocked(exportToCsv).mock.calls[0];
    expect(filename).toBe("riwayat-aceh-1y.csv");
    expect(new Set(headers).size).toBe(headers.length);
    expect(headers).toContain("Produk");
    const productsInRows = new Set(rows.map((r) => r[1]));
    expect(productsInRows).toEqual(new Set(["PERTAMAX", "PERTALITE"]));
    expect(rows).toHaveLength(5); // 2 PERTAMAX + 3 PERTALITE points
  });

  it("shows a real not-enough-data state for a single point (CMPX-33)", async () => {
    vi.spyOn(apiClient, "getHistory").mockResolvedValue({
      province: "Prov. Aceh",
      province_slug: "aceh",
      products: {
        PERTAMAX: [{ date: "2026-06-01", price_rupiah: 12600 }],
      },
    });
    renderWithI18n(<PriceHistoryChart slug="aceh" />);

    await waitFor(() => {
      expect(
        screen.getByText("Data belum cukup untuk grafik")
      ).toBeInTheDocument();
    });
    expect(screen.getByText(/Harga terkini: PERTAMAX: Rp 12.600/)).toBeTruthy();
    expect(
      screen.queryByRole("group", { name: /Grafik riwayat harga/ })
    ).toBeNull();
  });

  it("shows the error state with retry on non-404 failure", async () => {
    vi.spyOn(apiClient, "getHistory").mockRejectedValue(
      new ApiError("TIMEOUT")
    );

    renderWithI18n(<PriceHistoryChart slug="aceh" />);

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /Coba Lagi/i })
      ).toBeInTheDocument();
    });
  });
});
