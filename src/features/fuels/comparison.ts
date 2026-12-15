import type { Availability, ProvinceResponse } from "@/types/fuels/api";

export const MAX_COMPARISON_PROVINCES = 12;

/** Hard ceiling for the generated comparison query string, in characters. */
export const MAX_COMPARISON_QUERY_LENGTH = 2048;

export type AvailabilityFilter =
  "all" | "available" | "unavailable" | "missing";

export interface ComparisonRow {
  province: ProvinceResponse;
  price: number | null;
  availability: Availability | "missing";
  differenceFromAverage: number | null;
  differencePercent: number | null;
}

export interface ComparisonSummary {
  minimum: number | null;
  maximum: number | null;
  average: number | null;
  spread: number | null;
  cheapestSlug: string | null;
  priciestSlug: string | null;
  pricedCount: number;
}

export function parseComparisonSlugs(
  value: string | null,
  validSlugs: Set<string>
): string[] {
  if (!value) return [];
  const slugs = value
    .split(",")
    .map((slug) => slug.trim())
    .filter((slug) => slug.length > 0);
  return [...new Set(slugs)]
    .filter((slug) => validSlugs.has(slug))
    .slice(0, MAX_COMPARISON_PROVINCES);
}

export function calculateComparison(
  provinces: ProvinceResponse[],
  product: string
): { summary: ComparisonSummary; rows: ComparisonRow[] } {
  // Duplicate province slugs collapse to the first entry so a repeated slug
  // can never double-count in the summary statistics.
  const seen = new Set<string>();
  const uniqueProvinces = provinces.filter((province) => {
    if (seen.has(province.province_slug)) return false;
    seen.add(province.province_slug);
    return true;
  });

  const rows: ComparisonRow[] = uniqueProvinces.map(
    (province): ComparisonRow => {
      const item = province.products.find((entry) => entry.product === product);
      return {
        province,
        price: item?.availability === "available" ? item.price_rupiah : null,
        availability: item?.availability ?? "missing",
        differenceFromAverage: null,
        differencePercent: null,
      };
    }
  );
  const pricedRows = rows.filter((row) => row.price !== null);
  const prices = pricedRows.map((row) => row.price as number);
  const average = prices.length
    ? Math.round(prices.reduce((sum, price) => sum + price, 0) / prices.length)
    : null;
  const minimum = prices.length ? Math.min(...prices) : null;
  const maximum = prices.length ? Math.max(...prices) : null;
  const cheapest = pricedRows.find((row) => row.price === minimum) ?? null;
  const priciest = pricedRows.find((row) => row.price === maximum) ?? null;
  const summary: ComparisonSummary = {
    minimum,
    maximum,
    average,
    spread: minimum === null || maximum === null ? null : maximum - minimum,
    cheapestSlug: cheapest ? cheapest.province.province_slug : null,
    priciestSlug: priciest ? priciest.province.province_slug : null,
    pricedCount: pricedRows.length,
  };
  return {
    summary,
    rows: rows.map((row) => ({
      ...row,
      differenceFromAverage:
        row.price === null || average === null ? null : row.price - average,
      differencePercent:
        row.price === null || average === null || average === 0
          ? null
          : Math.round(((row.price - average) / average) * 1000) / 10,
    })),
  };
}

export function buildComparisonQuery(
  product: string,
  slugs: string[],
  sort: "asc" | "desc",
  availability: AvailabilityFilter,
  group: boolean,
  query = ""
): string {
  const params = new URLSearchParams();
  if (product) params.set("product", product);
  // Dedupe first, then drop slugs from the end until the encoded query fits
  // the length ceiling, so a hand-crafted URL can never grow without bound.
  const bounded = [
    ...new Set(slugs.map((slug) => slug.trim()).filter(Boolean)),
  ].slice(0, MAX_COMPARISON_PROVINCES);
  if (bounded.length)
    params.set(
      "provinces",
      bounded.slice(0, MAX_COMPARISON_PROVINCES).join(",")
    );
  if (sort === "desc") params.set("sort", sort);
  if (availability !== "all") params.set("availability", availability);
  if (group) params.set("group", "region");
  const trimmedQuery = query.trim().slice(0, 100);
  if (trimmedQuery) params.set("q", trimmedQuery);

  while (params.toString().length > MAX_COMPARISON_QUERY_LENGTH) {
    const current = params.get("provinces");
    if (!current) break;
    const parts = current.split(",");
    if (parts.length <= 1) {
      params.delete("provinces");
      break;
    }
    params.set("provinces", parts.slice(0, -1).join(","));
  }
  return params.toString();
}
