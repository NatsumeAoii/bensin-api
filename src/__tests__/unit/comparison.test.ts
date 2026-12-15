import { describe, expect, it } from "vitest";
import {
  buildComparisonQuery,
  calculateComparison,
  parseComparisonSlugs,
  MAX_COMPARISON_QUERY_LENGTH,
} from "@/features/fuels/comparison";
import type { ProvinceResponse } from "@/types/fuels/api";

const province = (slug: string, price: number | null): ProvinceResponse => ({
  province: slug,
  province_slug: slug,
  pertamina_updated_at: null,
  synced_at: "2026-01-01T00:00:00Z",
  products: [
    {
      product: "PERTALITE",
      price_rupiah: price,
      availability: price === null ? "unavailable" : "available",
    },
  ],
});

describe("comparison utilities", () => {
  it("filters invalid and duplicate URL slugs", () => {
    expect(
      parseComparisonSlugs(
        "aceh,aceh,nope,jawa-barat",
        new Set(["aceh", "jawa-barat"])
      )
    ).toEqual(["aceh", "jawa-barat"]);
  });

  it("calculates available-only statistics and differences", () => {
    const result = calculateComparison(
      [
        province("aceh", 10000),
        province("riau", 12000),
        province("papua", null),
      ],
      "PERTALITE"
    );
    expect(result.summary).toEqual({
      minimum: 10000,
      maximum: 12000,
      average: 11000,
      spread: 2000,
      cheapestSlug: "aceh",
      priciestSlug: "riau",
      pricedCount: 2,
    });
    expect(result.rows[1].differencePercent).toBe(9.1);
    expect(result.rows[2].differenceFromAverage).toBeNull();
  });

  it("builds a bounded canonical query", () => {
    expect(
      buildComparisonQuery("PERTALITE", ["aceh"], "desc", "available", true)
    ).toBe(
      "product=PERTALITE&provinces=aceh&sort=desc&availability=available&group=region"
    );
  });

  it("trims whitespace around URL slugs before dedupe", () => {
    expect(
      parseComparisonSlugs(
        " aceh , aceh ,jawa-barat ",
        new Set(["aceh", "jawa-barat"])
      )
    ).toEqual(["aceh", "jawa-barat"]);
  });

  it("collapses duplicate province slugs in calculateComparison", () => {
    const result = calculateComparison(
      [
        province("aceh", 10000),
        province("aceh", 99999),
        province("riau", 12000),
      ],
      "PERTALITE"
    );
    expect(result.rows).toHaveLength(2);
    expect(result.summary.average).toBe(11000);
    expect(result.summary.pricedCount).toBe(2);
  });

  it("keeps the built query within the length ceiling", () => {
    const manySlugs = Array.from(
      { length: 12 },
      (_, i) => `provinsi-${"x".repeat(300)}-${i}`
    );
    const query = buildComparisonQuery(
      "PERTALITE",
      manySlugs,
      "asc",
      "all",
      false,
      "a".repeat(100)
    );
    expect(query.length).toBeLessThanOrEqual(MAX_COMPARISON_QUERY_LENGTH);
  });

  it("includes the missing availability bucket and trimmed search", () => {
    expect(
      buildComparisonQuery("PERTALITE", [], "asc", "missing", false, "  aceh  ")
    ).toBe("product=PERTALITE&availability=missing&q=aceh");
  });
});
