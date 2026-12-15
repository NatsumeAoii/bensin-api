import type { HistoryPoint } from "@/types/fuels/api";
import { dedupePointsByDate } from "@/features/fuels/history-feed";

/** Range preset keys shared by the chart range pills. */
export type HistoryRangeKey = "1m" | "3m" | "1y" | "all";

/** Window size in days per preset; `null` means all-time (no filtering). */
export const HISTORY_RANGE_DAYS: Record<HistoryRangeKey, number | null> = {
  "1m": 30,
  "3m": 90,
  "1y": 365,
  all: null,
};

export function historyRangeDays(key: HistoryRangeKey): number | null {
  return HISTORY_RANGE_DAYS[key];
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Filters a product's change-event series to those within the selected range,
 * keeping the most recent point before the window so a step line starts at the
 * correct price rather than appearing to begin mid-chart.
 *
 * Boundaries are day-granular and inclusive: the window starts at UTC
 * midnight `days` days before `now`, so a point dated exactly on the cutoff
 * day is included exactly once regardless of the time of day `now` carries.
 * Same-day duplicates collapse (last point wins) via the shared feed policy.
 *
 * @param points - Chronological list of price-change events.
 * @param days   - Window size in days, or null for all-time (no filtering).
 * @param now    - Reference "now" (injectable for testing).
 */
export function filterByRange(
  points: HistoryPoint[],
  days: number | null,
  now: Date
): HistoryPoint[] {
  const series = dedupePointsByDate(points);
  if (days === null || series.length === 0) return series;

  const cutoffDate = new Date(now.getTime() - days * DAY_MS);
  const cutoff = Date.UTC(
    cutoffDate.getUTCFullYear(),
    cutoffDate.getUTCMonth(),
    cutoffDate.getUTCDate()
  );

  const within: HistoryPoint[] = [];
  let carry: HistoryPoint | null = null;
  for (const p of series) {
    const t = Date.parse(`${p.date}T00:00:00Z`);
    if (t >= cutoff) {
      within.push(p);
    } else {
      carry = p; // last valid point before the window
    }
  }
  if (carry && (within.length === 0 || within[0].date !== carry.date)) {
    return [carry, ...within];
  }
  return within;
}
