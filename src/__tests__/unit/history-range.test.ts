import { describe, it, expect } from "vitest";
import {
  filterByRange,
  HISTORY_RANGE_DAYS,
  historyRangeDays,
} from "@/features/fuels/history-range";
import type { HistoryPoint } from "@/types/fuels/api";

const NOW = new Date("2026-06-30T00:00:00Z");

function point(date: string, price: number): HistoryPoint {
  return { date, price_rupiah: price };
}

describe("filterByRange", () => {
  it("returns the original list when days is null (all-time)", () => {
    const points = [point("2026-01-01", 10000), point("2026-05-01", 11000)];
    expect(filterByRange(points, null, NOW)).toEqual(points);
  });

  it("returns an empty list unchanged regardless of range", () => {
    expect(filterByRange([], 30, NOW)).toEqual([]);
  });

  it("keeps points within the window", () => {
    const points = [
      point("2026-06-10", 10000),
      point("2026-06-20", 11000),
      point("2026-06-29", 12000),
    ];
    const result = filterByRange(points, 30, NOW);
    expect(result).toEqual(points);
  });

  it("prepends the last point before the window as a step anchor", () => {
    const points = [
      point("2026-01-01", 9000), // before 30-day window
      point("2026-06-25", 12000), // inside
    ];
    const result = filterByRange(points, 30, NOW);
    expect(result).toEqual([
      point("2026-01-01", 9000),
      point("2026-06-25", 12000),
    ]);
  });

  it("returns only the carried anchor when all points precede the window", () => {
    const points = [point("2026-01-01", 9000), point("2026-02-01", 9500)];
    const result = filterByRange(points, 30, NOW);
    // The most recent pre-window point is carried as the single anchor.
    expect(result).toEqual([point("2026-02-01", 9500)]);
  });

  it("does not duplicate an anchor that already sits at the window edge", () => {
    const onEdge = point("2026-06-01", 10000); // within the 30-day window
    const points = [onEdge, point("2026-06-20", 11000)];
    const result = filterByRange(points, 30, NOW);
    expect(result).toEqual(points);
    // No duplicate leading entry.
    expect(result.filter((p) => p.date === onEdge.date)).toHaveLength(1);
  });

  it("skips points with unparseable dates", () => {
    const points = [point("not-a-date", 9999), point("2026-06-20", 11000)];
    const result = filterByRange(points, 30, NOW);
    expect(result).toEqual([point("2026-06-20", 11000)]);
  });

  it("includes a point exactly on the cutoff day, once (UT-07 boundary)", () => {
    // NOW is 2026-06-30 (UTC midnight); 30-day window starts 2026-05-31.
    const boundary = point("2026-05-31", 10000);
    const result = filterByRange(
      [point("2026-05-01", 9000), boundary, point("2026-06-15", 11000)],
      30,
      NOW
    );
    expect(result.filter((p) => p.date === boundary.date)).toHaveLength(1);
    // The pre-window point still carries in as the step anchor.
    expect(result).toEqual([
      point("2026-05-01", 9000),
      boundary,
      point("2026-06-15", 11000),
    ]);
  });

  it("treats the boundary day-granularly regardless of now's time of day", () => {
    const afternoon = new Date("2026-06-30T15:30:00Z");
    const result = filterByRange(
      [point("2026-05-31", 10000), point("2026-06-15", 11000)],
      30,
      afternoon
    );
    expect(result.map((p) => p.date)).toContain("2026-05-31");
  });

  it("collapses same-day duplicates keeping the last point", () => {
    const result = filterByRange(
      [
        point("2026-06-10", 10000),
        point("2026-06-10", 10500),
        point("2026-06-20", 11000),
      ],
      30,
      NOW
    );
    expect(result).toEqual([
      point("2026-06-10", 10500),
      point("2026-06-20", 11000),
    ]);
  });

  it("exports the preset day map for UI pills (UT-07)", () => {
    expect(HISTORY_RANGE_DAYS).toEqual({
      "1m": 30,
      "3m": 90,
      "1y": 365,
      all: null,
    });
    expect(historyRangeDays("3m")).toBe(90);
    expect(historyRangeDays("all")).toBeNull();
  });

  it("handles a single point inside the window", () => {
    const points = [point("2026-06-15", 10000)];
    expect(filterByRange(points, 30, NOW)).toEqual(points);
  });
});
