import { describe, it, expect } from "vitest";
import {
  buildChangeFeed,
  dedupePointsByDate,
  roundChangePercent,
} from "@/features/fuels/history-feed";
import type { HistoryPoint } from "@/types/fuels/api";

function pt(date: string, price: number): HistoryPoint {
  return { date, price_rupiah: price };
}

describe("buildChangeFeed", () => {
  it("returns empty for empty histories", () => {
    expect(buildChangeFeed([])).toEqual([]);
  });

  it("returns empty when no prices change", () => {
    const result = buildChangeFeed([
      {
        slug: "aceh",
        name: "Aceh",
        products: {
          Pertalite: [pt("2026-01-01", 10000), pt("2026-02-01", 10000)],
        },
      },
    ]);
    expect(result).toEqual([]);
  });

  it("emits one event for two different prices", () => {
    const result = buildChangeFeed([
      {
        slug: "aceh",
        name: "Aceh",
        products: {
          Pertalite: [pt("2026-01-01", 10000), pt("2026-02-01", 12000)],
        },
      },
    ]);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      date: "2026-02-01",
      province: "Aceh",
      province_slug: "aceh",
      product: "Pertalite",
      old_price: 10000,
      new_price: 12000,
      change_absolute: 2000,
    });
    expect(result[0].change_percent).toBe(20);
  });

  it("emits no event when all prices are the same", () => {
    const result = buildChangeFeed([
      {
        slug: "bali",
        name: "Bali",
        products: {
          Solar: [
            pt("2026-01-01", 6800),
            pt("2026-03-01", 6800),
            pt("2026-06-01", 6800),
          ],
        },
      },
    ]);
    expect(result).toEqual([]);
  });

  it("sorts by date descending then province name", () => {
    const result = buildChangeFeed([
      {
        slug: "bali",
        name: "Bali",
        products: {
          Pertalite: [pt("2026-01-01", 10000), pt("2026-03-01", 11000)],
        },
      },
      {
        slug: "aceh",
        name: "Aceh",
        products: {
          Pertalite: [pt("2026-01-01", 10000), pt("2026-06-01", 12000)],
        },
      },
    ]);
    expect(result).toHaveLength(2);
    expect(result[0].date).toBe("2026-06-01");
    expect(result[0].province).toBe("Aceh");
    expect(result[1].date).toBe("2026-03-01");
    expect(result[1].province).toBe("Bali");
  });

  it("handles multiple products per province", () => {
    const result = buildChangeFeed([
      {
        slug: "aceh",
        name: "Aceh",
        products: {
          Pertalite: [pt("2026-01-01", 10000), pt("2026-02-01", 11000)],
          Solar: [pt("2026-01-01", 6800), pt("2026-02-01", 7000)],
        },
      },
    ]);
    expect(result).toHaveLength(2);
    const products = result.map((e) => e.product).sort();
    expect(products).toEqual(["Pertalite", "Solar"]);
  });

  it("collapses same-day duplicates keeping the last point (UT-06)", () => {
    const result = buildChangeFeed([
      {
        slug: "aceh",
        name: "Aceh",
        products: {
          Pertalite: [
            pt("2026-01-01", 10000),
            pt("2026-02-01", 11000),
            pt("2026-02-01", 11500),
          ],
        },
      },
    ]);
    expect(result).toHaveLength(1);
    expect(result[0].new_price).toBe(11500);
    expect(result[0].change_absolute).toBe(1500);
  });

  it("dedupePointsByDate sorts ascending and drops invalid points", () => {
    const result = dedupePointsByDate([
      pt("2026-02-01", 11000),
      pt("not-a-date", 1),
      pt("2026-01-01", Number.NaN),
      pt("2026-01-01", 10000),
    ]);
    expect(result).toEqual([pt("2026-01-01", 10000), pt("2026-02-01", 11000)]);
  });

  it("orders ties like the Python builder: date, slug, product descending", () => {
    const result = buildChangeFeed([
      {
        slug: "bali",
        name: "Bali",
        products: {
          Solar: [pt("2026-01-01", 6800), pt("2026-02-01", 7000)],
          Pertalite: [pt("2026-01-01", 10000), pt("2026-02-01", 11000)],
        },
      },
      {
        slug: "aceh",
        name: "Aceh",
        products: {
          Pertalite: [pt("2026-01-01", 10000), pt("2026-02-01", 12000)],
        },
      },
    ]);
    expect(result.map((e) => `${e.province_slug}/${e.product}`)).toEqual([
      "bali/Solar",
      "bali/Pertalite",
      "aceh/Pertalite",
    ]);
  });

  it("rounds percent to two decimals (shared rounding policy)", () => {
    expect(roundChangePercent(16.666666)).toBe(16.67);
    expect(roundChangePercent(-2.5)).toBe(-2.5);
  });

  it("reports 0% instead of Infinity when the previous price is 0", () => {
    const result = buildChangeFeed([
      {
        slug: "bali",
        name: "Bali",
        products: {
          Pertalite: [pt("2026-01-01", 0), pt("2026-02-01", 10000)],
        },
      },
    ]);
    expect(result[0].change_percent).toBe(0);
  });

  it("is stable across repeated builds of the same histories", () => {
    const histories = [
      {
        slug: "aceh",
        name: "Aceh",
        products: {
          Solar: [pt("2026-01-01", 6800), pt("2026-03-01", 7000)],
          Pertalite: [pt("2026-01-01", 10000), pt("2026-03-01", 11000)],
        },
      },
    ];
    expect(buildChangeFeed(histories)).toEqual(buildChangeFeed(histories));
  });

  // Cross-language fixture (S14): expected events are exactly what
  // pipeline/history.py build_history_feed produces for the same series.
  it("matches the Python build_history_feed fixture (S14)", () => {
    const result = buildChangeFeed([
      {
        slug: "aceh",
        name: "Prov. Aceh",
        products: {
          PERTAMAX: [pt("2026-01-01", 12400), pt("2026-02-01", 12600)],
          PERTALITE: [pt("2026-01-01", 10000), pt("2026-02-01", 10000)],
        },
      },
      {
        slug: "bali",
        name: "Prov. Bali",
        products: {
          PERTAMAX: [pt("2026-01-15", 13000), pt("2026-03-01", 12750)],
        },
      },
    ]);
    expect(result).toEqual([
      {
        date: "2026-03-01",
        province: "Prov. Bali",
        province_slug: "bali",
        product: "PERTAMAX",
        old_price: 13000,
        new_price: 12750,
        change_absolute: -250,
        change_percent: -1.92,
      },
      {
        date: "2026-02-01",
        province: "Prov. Aceh",
        province_slug: "aceh",
        product: "PERTAMAX",
        old_price: 12400,
        new_price: 12600,
        change_absolute: 200,
        change_percent: 1.61,
      },
    ]);
  });

  it("computes negative change for price decrease", () => {
    const result = buildChangeFeed([
      {
        slug: "bali",
        name: "Bali",
        products: {
          Pertalite: [pt("2026-01-01", 12000), pt("2026-02-01", 10000)],
        },
      },
    ]);
    expect(result).toHaveLength(1);
    expect(result[0].change_absolute).toBe(-2000);
    expect(result[0].change_percent).toBeCloseTo(-16.67, 1);
  });
});
