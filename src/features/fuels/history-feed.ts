import type { HistoryPoint, PriceChangeEvent } from "@/types/fuels/api";
import { parseDateOnly } from "@/utils/date";

interface ProvinceHistory {
  slug: string;
  name: string;
  products: Record<string, HistoryPoint[]>;
}

/**
 * Percent rounding policy shared with the Python pipeline builder
 * (`pipeline/history.py` uses `round(..., 2)`): two decimal places.
 * A zero previous price yields 0 instead of Infinity — the pipeline
 * validates prices to positive integers, so this is a defensive branch.
 */
export function roundChangePercent(percent: number): number {
  return Number(percent.toFixed(2));
}

/**
 * Same-day dedupe policy shared with the pipeline's history writer
 * (`pipeline/history.py` keeps one point per day): when a day is somehow
 * recorded twice, the LAST point for that day wins. The result is sorted
 * ascending by date so repeated builds are byte-stable.
 */
export function dedupePointsByDate(points: HistoryPoint[]): HistoryPoint[] {
  const byDate = new Map<string, HistoryPoint>();
  for (const point of points) {
    if (!Number.isFinite(point.price_rupiah)) continue;
    if (parseDateOnly(point.date) === null) continue;
    byDate.set(point.date, point);
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Builds the price-change feed on the client (fallback when the published
 * aggregate `feed.json` cannot be loaded). Output ordering mirrors the
 * Python builder exactly — date desc, then province_slug desc, then
 * product desc — so both implementations produce the same feed for the
 * same histories (see the cross-language fixture test).
 */
export function buildChangeFeed(
  histories: ProvinceHistory[]
): PriceChangeEvent[] {
  // Group by (province, product) first so duplicate province entries are
  // merged before dedupe, instead of emitting competing events.
  const grouped = new Map<
    string,
    { slug: string; name: string; product: string; points: HistoryPoint[] }
  >();
  for (const province of histories) {
    for (const [product, points] of Object.entries(province.products)) {
      const key = `${province.slug}\u0000${product}`;
      const existing = grouped.get(key);
      if (existing) {
        existing.points.push(...points);
      } else {
        grouped.set(key, {
          slug: province.slug,
          name: province.name,
          product,
          points: [...points],
        });
      }
    }
  }

  const events: PriceChangeEvent[] = [];
  for (const { slug, name, product, points } of grouped.values()) {
    const series = dedupePointsByDate(points);
    for (let i = 1; i < series.length; i++) {
      const prev = series[i - 1];
      const curr = series[i];
      if (curr.price_rupiah === prev.price_rupiah) continue;
      const changeAbsolute = curr.price_rupiah - prev.price_rupiah;
      const changePercent =
        prev.price_rupiah !== 0
          ? (changeAbsolute / prev.price_rupiah) * 100
          : 0;
      events.push({
        date: curr.date,
        province: name,
        province_slug: slug,
        product,
        old_price: prev.price_rupiah,
        new_price: curr.price_rupiah,
        change_absolute: changeAbsolute,
        change_percent: roundChangePercent(changePercent),
      });
    }
  }

  // Python: sorted(key=(date, province_slug, product), reverse=True).
  events.sort((a, b) => {
    const dateCmp = b.date.localeCompare(a.date);
    if (dateCmp !== 0) return dateCmp;
    const slugCmp = b.province_slug.localeCompare(a.province_slug);
    if (slugCmp !== 0) return slugCmp;
    return b.product.localeCompare(a.product);
  });

  return events;
}
