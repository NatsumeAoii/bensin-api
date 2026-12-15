import { describe, it, expect } from "vitest";
import {
  filterByName,
  filterProvinces,
  matchesSearchQuery,
} from "@/features/search/search";
import type { IndexProvinceEntry } from "@/types/fuels/api";

function makeProvince(name: string): IndexProvinceEntry {
  return {
    name,
    slug: name.toLowerCase().replace(/\s+/g, "-"),
    path: `/v1/provinsi/${name.toLowerCase().replace(/\s+/g, "-")}.json`,
    pertamina_updated_at: "2024-01-01T00:00:00Z",
    synced_at: "2024-01-01T00:00:00Z",
    products_count: 9,
    file_size_bytes: 1024,
  };
}

const provinces: IndexProvinceEntry[] = [
  makeProvince("Jawa Barat"),
  makeProvince("Jawa Tengah"),
  makeProvince("Jawa Timur"),
  makeProvince("Bali"),
  makeProvince("DKI Jakarta"),
  makeProvince("DI Yogyakarta"),
];

describe("filterProvinces", () => {
  it("returns all provinces when query is empty", () => {
    const result = filterProvinces(provinces, "");
    expect(result).toEqual(provinces);
  });

  it("filters by case-insensitive substring match", () => {
    const result = filterProvinces(provinces, "jawa");
    expect(result).toHaveLength(3);
    expect(result.map((p) => p.name)).toEqual([
      "Jawa Barat",
      "Jawa Tengah",
      "Jawa Timur",
    ]);
  });

  it("matches case-insensitively with uppercase query", () => {
    const result = filterProvinces(provinces, "BALI");
    expect(result).toHaveLength(1);
    expect(result[0].name).toBe("Bali");
  });

  it("returns empty array when no provinces match", () => {
    const result = filterProvinces(provinces, "xyz");
    expect(result).toEqual([]);
  });

  it("truncates query to 100 characters", () => {
    const longQuery = "a".repeat(200);
    const result = filterProvinces(provinces, longQuery);
    expect(result).toEqual([]);
  });

  it("does not mutate the input array", () => {
    const original = [...provinces];
    filterProvinces(provinces, "jawa");
    expect(provinces).toEqual(original);
  });

  it("matches partial substrings", () => {
    const result = filterProvinces(provinces, "jak");
    expect(result).toHaveLength(1);
    expect(result[0].name).toBe("DKI Jakarta");
  });

  it("returns all provinces for a whitespace-only query (UT-18 regression)", () => {
    expect(filterProvinces(provinces, "   ")).toEqual(provinces);
    expect(filterProvinces(provinces, " \t\n ")).toEqual(provinces);
  });

  it("requires every token to match (token AND)", () => {
    const result = filterProvinces(provinces, "jawa barat");
    expect(result.map((p) => p.name)).toEqual(["Jawa Barat"]);
    expect(filterProvinces(provinces, "jawa xyz")).toEqual([]);
  });

  it("resolves the jogja alias to Yogyakarta", () => {
    expect(filterProvinces(provinces, "jogja").map((p) => p.name)).toEqual([
      "DI Yogyakarta",
    ]);
    expect(filterProvinces(provinces, "yogyakarta").map((p) => p.name)).toEqual(
      ["DI Yogyakarta"]
    );
  });

  it("resolves the dki alias to Jakarta", () => {
    expect(filterProvinces(provinces, "dki").map((p) => p.name)).toEqual([
      "DKI Jakarta",
    ]);
  });

  it("matches diacritics-insensitively", () => {
    const items = [{ name: "Résumé Utara" }, { name: "Biasa Selatan" }];
    expect(filterByName(items, (i) => i.name, "resume")).toEqual([items[0]]);
    expect(matchesSearchQuery("Résumé Utara", "RESUME")).toBe(true);
  });

  it("does not crash on prototype-polluting tokens", () => {
    expect(() => filterProvinces(provinces, "__proto__")).not.toThrow();
    expect(filterProvinces(provinces, "__proto__")).toEqual([]);
    expect(filterProvinces(provinces, "constructor")).toEqual([]);
  });

  it("trims surrounding whitespace before matching", () => {
    expect(filterProvinces(provinces, "  bali  ")).toHaveLength(1);
  });
});
