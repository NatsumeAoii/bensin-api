import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  highlightRanges,
  parseLocationSearchIndex,
  rankLocationResults,
  type LocationSearchEntry,
} from "@/features/search";
import { LOCATION_FAMILY_INFO } from "@/features/locations/location";

function entry(overrides: Partial<LocationSearchEntry>): LocationSearchEntry {
  return {
    family: "spbu",
    id: "1",
    title: "SPBU 1",
    kind: "SPBU",
    city: "Banda Aceh",
    province: "Aceh",
    address: "Jl. Sudirman",
    path: "/lokasi/spbu/aceh/banda-aceh-kota",
    shareKey: '["spbu","1"]',
    ...overrides,
  };
}

describe("rankLocationResults (NEW-07)", () => {
  it("ranks a title prefix above a mere address mention", () => {
    const entries = [
      entry({ id: "9", title: "SPBU 9", address: "Jl. Jogja Raya" }),
      entry({ id: "3", title: "Jogja SPBU 3", address: "Jl. Lain" }),
    ];
    const ranked = rankLocationResults(entries, "jogja");
    expect(ranked[0].entry.id).toBe("3");
    expect(ranked[0].score).toBeGreaterThan(ranked[1].score);
  });

  it("differs from naive substring ordering on a fixture", () => {
    const entries = [
      entry({ id: "1", title: "Toko Bright Jakarta" }),
      entry({
        id: "2",
        title: "Jakarta LPG Agen",
        family: "lpg",
        kind: "LPG AGENCY",
      }),
    ];
    const naive = entries.filter((e) =>
      e.title.toLowerCase().includes("jakarta")
    );
    const ranked = rankLocationResults(entries, "jakarta");
    expect(ranked.map((r) => r.entry.id)).not.toEqual(naive.map((e) => e.id));
    expect(ranked[0].entry.id).toBe("2");
  });

  it("filters by family and respects the limit", () => {
    const entries = [
      entry({ id: "1" }),
      entry({ id: "2", family: "ev", kind: "EV Charging" }),
      entry({ id: "3", family: "ev", kind: "EV Charging" }),
    ];
    expect(
      rankLocationResults(entries, "spbu", { family: "ev" }).map(
        (r) => r.entry.family
      )
    ).toEqual(["ev", "ev"]);
    expect(rankLocationResults(entries, "", { limit: 2 })).toHaveLength(2);
  });

  it("matches aliases (jogja finds Yogyakarta)", () => {
    const entries = [
      entry({
        id: "7",
        title: "SPBU 7",
        city: "Yogyakarta",
        province: "DI Yogyakarta",
      }),
    ];
    expect(rankLocationResults(entries, "jogja")).toHaveLength(1);
    expect(rankLocationResults(entries, "dki")).toHaveLength(0);
  });
});

describe("highlightRanges (NEW-07)", () => {
  it("returns merged ranges for every token", () => {
    const ranges = highlightRanges("SPBU Cairo di Cairo", "cairo spbu");
    expect(ranges).toEqual([
      { start: 0, end: 4 },
      { start: 5, end: 10 },
      { start: 14, end: 19 },
    ]);
  });

  it("returns no ranges for an empty query", () => {
    expect(highlightRanges("SPBU", "  ")).toEqual([]);
    expect(highlightRanges("SPBU", "xyz")).toEqual([]);
  });
});

describe("committed search index (PG-14)", () => {
  const raw = JSON.parse(
    readFileSync(
      resolve(process.cwd(), "public/lokasi/search-index.json"),
      "utf8"
    )
  ) as unknown;
  const index = parseLocationSearchIndex(raw);

  it("covers the whole directory with deep-link paths", () => {
    expect(index.total).toBe(6356);
    expect(index.entries).toHaveLength(6356);
    for (const e of index.entries) {
      expect(e.path.startsWith("/lokasi/")).toBe(true);
      expect(LOCATION_FAMILY_INFO[e.family]).toBeDefined();
      expect(e.shareKey.startsWith('["')).toBe(true);
    }
  });

  it("ranks the committed index well under 200 ms (median)", () => {
    const runs: number[] = [];
    for (let i = 0; i < 15; i++) {
      const start = performance.now();
      rankLocationResults(index.entries, "jakarta sudirman", { limit: 50 });
      runs.push(performance.now() - start);
    }
    runs.sort((a, b) => a - b);
    const median = runs[Math.floor(runs.length / 2)];
    expect(median).toBeLessThan(200);
  });

  it("rejects malformed payloads", () => {
    expect(() => parseLocationSearchIndex({ nope: true })).toThrow();
    expect(() => parseLocationSearchIndex(null)).toThrow();
  });
});
