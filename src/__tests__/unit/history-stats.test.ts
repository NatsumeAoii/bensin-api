import { describe, it, expect } from "vitest";
import {
  computeHistoryStats,
  computePerSeriesStats,
} from "@/features/fuels/history-stats";
import type { HistoryPoint } from "@/types/fuels/api";

function pt(date: string, price: number): HistoryPoint {
  return { date, price_rupiah: price };
}

describe("computeHistoryStats", () => {
  it("returns null for an empty series", () => {
    expect(computeHistoryStats([])).toBeNull();
  });

  it("returns zero change for a single point", () => {
    const stats = computeHistoryStats([pt("2026-01-01", 10000)]);
    expect(stats).toEqual({
      startPrice: 10000,
      endPrice: 10000,
      changeAbsolute: 0,
      changePercent: 0,
      pointCount: 1,
      minPrice: 10000,
      maxPrice: 10000,
      startDate: "2026-01-01",
      endDate: "2026-01-01",
      changeCount: 0,
    });
  });

  it("computes correct delta for multiple points", () => {
    const stats = computeHistoryStats([
      pt("2026-01-01", 10000),
      pt("2026-03-01", 12000),
      pt("2026-06-01", 11000),
    ]);
    expect(stats).not.toBeNull();
    expect(stats!.startPrice).toBe(10000);
    expect(stats!.endPrice).toBe(11000);
    expect(stats!.changeAbsolute).toBe(1000);
    expect(stats!.changePercent).toBe(10);
    expect(stats!.pointCount).toBe(3);
  });

  it("returns 0% when all prices are the same", () => {
    const stats = computeHistoryStats([
      pt("2026-01-01", 12600),
      pt("2026-03-01", 12600),
      pt("2026-06-01", 12600),
    ]);
    expect(stats).not.toBeNull();
    expect(stats!.changeAbsolute).toBe(0);
    expect(stats!.changePercent).toBe(0);
  });

  it("reports range min/max and the number of actual changes", () => {
    const stats = computeHistoryStats([
      pt("2026-01-01", 10000),
      pt("2026-02-01", 12000),
      pt("2026-03-01", 12000),
      pt("2026-04-01", 9000),
    ]);
    expect(stats).not.toBeNull();
    expect(stats!.minPrice).toBe(9000);
    expect(stats!.maxPrice).toBe(12000);
    expect(stats!.changeCount).toBe(2);
    expect(stats!.startDate).toBe("2026-01-01");
    expect(stats!.endDate).toBe("2026-04-01");
  });

  it("ignores points with invalid dates or non-finite prices", () => {
    const stats = computeHistoryStats([
      pt("not-a-date", 999999),
      pt("2026-01-01", Number.NaN),
      pt("2026-02-01", 11000),
    ]);
    expect(stats).not.toBeNull();
    expect(stats!.pointCount).toBe(1);
    expect(stats!.maxPrice).toBe(11000);
  });

  it("computes per-series stats independently (UT-08)", () => {
    const result = computePerSeriesStats([
      {
        name: "PERTAMAX",
        points: [pt("2026-01-01", 10000), pt("2026-02-01", 11000)],
      },
      {
        name: "PERTALITE",
        points: [pt("2026-01-01", 8000), pt("2026-02-01", 7000)],
      },
      { name: "DEXLITE", points: [] },
    ]);
    expect(result.map((r) => r.name)).toEqual([
      "PERTAMAX",
      "PERTALITE",
      "DEXLITE",
    ]);
    expect(result[0].stats!.changeAbsolute).toBe(1000);
    expect(result[1].stats!.changeAbsolute).toBe(-1000);
    expect(result[1].stats!.minPrice).toBe(7000);
    expect(result[2].stats).toBeNull();
    // Multi-series stats must equal computing each series on its own.
    expect(result[0].stats).toEqual(
      computeHistoryStats([pt("2026-01-01", 10000), pt("2026-02-01", 11000)])
    );
  });

  it("handles negative change (price decrease)", () => {
    const stats = computeHistoryStats([
      pt("2026-01-01", 12000),
      pt("2026-06-01", 10000),
    ]);
    expect(stats).not.toBeNull();
    expect(stats!.changeAbsolute).toBe(-2000);
    expect(stats!.changePercent).toBeCloseTo(-16.666, 1);
  });
});
