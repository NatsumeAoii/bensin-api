import { describe, expect, it } from "vitest";
import {
  historyFeedResponseSchema,
  indexResponseSchema,
  productSchema,
  provinceResponseSchema,
} from "../../types/fuels/schemas";
import {
  locationCatalogSchema,
  locationSummarySchema,
} from "../../types/locations/location-schemas";
import { isKnownProductName, PRODUCT_ORDER } from "../../types/fuels/products";

const validProduct = {
  product: "PERTAMAX",
  price_rupiah: 12600,
  availability: "available",
  pertamina_updated_at: "2026-06-01T15:59:37.000Z",
};

describe("product schema price rules (TY-03)", () => {
  it("accepts a positive integer price when available", () => {
    expect(productSchema.safeParse(validProduct).success).toBe(true);
  });

  it("rejects negative and float prices", () => {
    expect(
      productSchema.safeParse({ ...validProduct, price_rupiah: -5 }).success
    ).toBe(false);
    expect(
      productSchema.safeParse({ ...validProduct, price_rupiah: 12.5 }).success
    ).toBe(false);
  });

  it("rejects price 0 everywhere (0 upstream means unavailable/null)", () => {
    expect(
      productSchema.safeParse({ ...validProduct, price_rupiah: 0 }).success
    ).toBe(false);
    expect(
      productSchema.safeParse({
        product: "X",
        price_rupiah: null,
        availability: "unavailable",
      }).success
    ).toBe(true);
    expect(
      productSchema.safeParse({
        product: "X",
        price_rupiah: 100,
        availability: "unavailable",
      }).success
    ).toBe(false);
    expect(
      productSchema.safeParse({
        product: "X",
        price_rupiah: null,
        availability: "available",
      }).success
    ).toBe(false);
  });

  it("accepts lifecycle fields and the brand stub (TY-05/TY-10)", () => {
    const parsed = productSchema.safeParse({
      ...validProduct,
      effective_from: "2026-06-01T15:59:37.000Z",
      observed_at: "2026-06-07T10:52:30.997106Z",
      brand: "ExampleBrand",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.effective_from).toBe("2026-06-01T15:59:37.000Z");
      expect(parsed.data.brand).toBe("ExampleBrand");
    }
    // Brand stays optional: pre-stub payloads remain valid.
    expect(productSchema.safeParse(validProduct).success).toBe(true);
  });

  it("accepts unknown upstream product names (TY-07)", () => {
    expect(
      productSchema.safeParse({
        product: "SOME FUTURE FUEL",
        price_rupiah: 15000,
        availability: "available",
      }).success
    ).toBe(true);
    expect(isKnownProductName("PERTAMAX")).toBe(true);
    expect(isKnownProductName("SOME FUTURE FUEL")).toBe(false);
    expect(PRODUCT_ORDER).toContain("PERTAMAX PERTASHOP");
  });
});

describe("version gate (TY-02)", () => {
  const baseIndex = {
    api_name: "Pertamindex API",
    version: "v1",
    author: "x",
    github_repository: "https://example.test/repo",
    synced_at: "2026-06-07T10:52:30.988674Z",
    pertamina_updated_at: null,
    provinsi_count: 0,
    provinsi: {},
    endpoints: {},
  };

  it("accepts the supported v1 major", () => {
    expect(indexResponseSchema.safeParse(baseIndex).success).toBe(true);
  });

  it("rejects an unknown future major with a readable issue", () => {
    const parsed = indexResponseSchema.safeParse({
      ...baseIndex,
      version: "v2",
    });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      expect(parsed.error.issues[0]?.message).toContain("v1");
    }
  });
});

describe("province and history refinements (TY-04)", () => {
  it("rejects non-ISO timestamps and invalid history dates", () => {
    expect(
      provinceResponseSchema.safeParse({
        province: "Prov. Aceh",
        province_slug: "aceh",
        pertamina_updated_at: null,
        synced_at: "07/06/2026",
        products: [validProduct],
      }).success
    ).toBe(false);
  });

  it("rejects float history prices and impossible dates", () => {
    const feed = (price: number, date: string) =>
      historyFeedResponseSchema.safeParse({
        synced_at: "2026-06-07T10:52:30.000Z",
        count: 1,
        events: [
          {
            date,
            province: "Prov. Aceh",
            province_slug: "aceh",
            product: "PERTAMAX",
            old_price: 12000,
            new_price: price,
            change_absolute: price - 12000,
            change_percent: 1.5,
          },
        ],
      });
    expect(feed(12600, "2026-06-07").success).toBe(true);
    expect(feed(12600.5, "2026-06-07").success).toBe(false);
    expect(feed(12600, "2026-02-30").success).toBe(false);
  });
});

describe("location freshness fields (TY-06)", () => {
  it("accepts catalog freshness at the top level and per family", () => {
    const parsed = locationCatalogSchema.safeParse({
      version: "v1",
      generated_at: "2026-06-07T10:52:30.000Z",
      synced_at: "2026-06-07T10:52:30.000Z",
      status: "fresh",
      sections: [],
      families: [
        {
          id: "spbu",
          label: "SPBU",
          total: 1,
          unit: "station",
          partition: "city",
          synced_at: "2026-06-07T10:52:30.000Z",
        },
      ],
    });
    expect(parsed.success).toBe(true);
  });

  it("accepts a summary without freshness (pre-TY-06 snapshots)", () => {
    const parsed = locationSummarySchema.safeParse({
      prices: {
        provinces: 40,
        products: 9,
        source_status: "fresh",
        pertamina_updated_at: null,
        synced_at: "2026-06-07T10:52:30.000Z",
        history_provinces: 40,
        history_points: 10,
      },
      totals: { spbu: 1, lpg: 2, ev: 3, bright: 4, outlets: 10 },
      ev: { spklu: 1, spbklu: 2, provinces: 1 },
      provinces: { spbu: 1, lpg: 1, ev: 1 },
      cities: { bright: 1 },
      validation: { source: "x", checks: [], all_ok: true },
      excluded: {},
    });
    expect(parsed.success).toBe(true);
  });
});
