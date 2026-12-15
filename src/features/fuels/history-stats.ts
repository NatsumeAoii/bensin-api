import type { HistoryPoint } from "@/types/fuels/api";
import { parseDateOnly } from "@/utils/date";

export interface HistoryStats {
  startPrice: number;
  endPrice: number;
  changeAbsolute: number;
  /** Percent change from first to last price; 0 when the start price is 0. */
  changePercent: number;
  pointCount: number;
  /** Lowest price in the (valid) series. */
  minPrice: number;
  /** Highest price in the (valid) series. */
  maxPrice: number;
  /** Date of the first valid point (`YYYY-MM-DD`), when available. */
  startDate: string | null;
  /** Date of the last valid point (`YYYY-MM-DD`), when available. */
  endDate: string | null;
  /** Number of consecutive pairs whose price differs. */
  changeCount: number;
}

export interface NamedSeriesStats {
  name: string;
  stats: HistoryStats | null;
}

function isValidPoint(point: HistoryPoint): boolean {
  return (
    Number.isFinite(point.price_rupiah) &&
    (parseDateOnly(point.date) !== null ||
      !Number.isNaN(new Date(point.date).getTime()))
  );
}

/**
 * Computes stats for one series. Points with a non-finite price or an
 * unparseable date are ignored instead of poisoning min/max with NaN.
 */
export function computeHistoryStats(
  series: HistoryPoint[]
): HistoryStats | null {
  const valid = series.filter(isValidPoint);
  if (valid.length === 0) return null;

  const startPrice = valid[0].price_rupiah;
  const endPrice = valid[valid.length - 1].price_rupiah;
  const changeAbsolute = endPrice - startPrice;
  const changePercent =
    startPrice === 0 ? 0 : (changeAbsolute / startPrice) * 100;

  let minPrice = startPrice;
  let maxPrice = startPrice;
  let changeCount = 0;
  for (let i = 0; i < valid.length; i++) {
    const price = valid[i].price_rupiah;
    if (price < minPrice) minPrice = price;
    if (price > maxPrice) maxPrice = price;
    if (i > 0 && price !== valid[i - 1].price_rupiah) changeCount++;
  }

  return {
    startPrice,
    endPrice,
    changeAbsolute,
    changePercent,
    pointCount: valid.length,
    minPrice,
    maxPrice,
    startDate: valid[0].date,
    endDate: valid[valid.length - 1].date,
    changeCount,
  };
}

/**
 * Per-series stats for every selected series — the multi-series counterpart
 * of {@link computeHistoryStats}. Each entry is computed independently, so
 * a chart drawing three series can describe all three truthfully instead
 * of silently describing only the first.
 */
export function computePerSeriesStats(
  series: Array<{ name: string; points: HistoryPoint[] }>
): NamedSeriesStats[] {
  return series.map(({ name, points }) => ({
    name,
    stats: computeHistoryStats(points),
  }));
}
