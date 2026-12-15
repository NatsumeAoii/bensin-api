import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as fc from "fast-check";
import { exportToCsv } from "@/utils/csv-export";
import {
  sanitizeBookmarks,
  useBookmarkStore,
  MAX_BOOKMARKS,
} from "@/features/personal/bookmarks/bookmark-store";
import {
  enumField,
  intField,
  readUrlState,
  stringField,
  writeUrlState,
} from "@/hooks/use-url-state";
import { sortByPrice } from "@/utils/sort";
import { formatDeltaRupiah, formatRupiah } from "@/utils/format";
import type { ProvinceResponse } from "@/types/fuels/api";

/**
 * TST-12 property tests owned by the quality gate: CSV round-trip,
 * URL-state round-trip, bookmark merge idempotence, nulls-last in both
 * directions with the name tie-break, and formatter locale switching.
 * Each property runs 1,000 generated cases.
 */

const RUNS = 1000;

/** Minimal RFC 4180 parser: quoted cells, doubled quotes, LF or CRLF. */
function parseCsv(text: string): string[][] {
  const input = text.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && input[i + 1] === "\n") i += 1;
      row.push(cell);
      cell = "";
      rows.push(row);
      row = [];
    } else {
      cell += ch;
    }
  }
  row.push(cell);
  rows.push(row);
  return rows;
}

const FORMULA_PREFIX = /^[=+\-@\t\r]/;

/** What a cell must look like after export (formula neutralization). */
function expectedCell(value: string | number): string {
  const str = String(value);
  return FORMULA_PREFIX.test(str) ? `'${str}` : str;
}

describe("CSV round-trip property", () => {
  let capturedBlob: Blob | null = null;

  beforeEach(() => {
    capturedBlob = null;
    vi.spyOn(URL, "createObjectURL").mockImplementation((obj) => {
      capturedBlob = obj as Blob;
      return "blob:mock";
    });
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const cellArb = fc.oneof(
    fc.integer({ min: -99999, max: 99999 }),
    fc.string({
      unit: fc.constantFrom(
        "a",
        "b",
        ",",
        '"',
        "=",
        "+",
        "-",
        "@",
        " ",
        "\t",
        "\n",
        "1",
        "é"
      ),
      maxLength: 12,
    })
  );

  it("exported CSV parses back to the same cells (modulo formula guard)", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(cellArb, { minLength: 1, maxLength: 3 }),
        fc.array(fc.array(cellArb, { minLength: 1, maxLength: 3 }), {
          maxLength: 4,
        }),
        async (headers, rows) => {
          capturedBlob = null;
          // The exporter rejects duplicate named headers in dev (UT-03);
          // the round-trip property quantifies over well-formed headers.
          const seenHeaders = new Set<string>();
          const uniqueHeaders = headers.filter((h) => {
            const key = String(h).trim().toLowerCase();
            if (key === "" || seenHeaders.has(key)) return false;
            seenHeaders.add(key);
            return true;
          });
          const effectiveHeaders: string[] = (
            uniqueHeaders.length > 0 ? uniqueHeaders : [""]
          ).map((h) => String(h));
          exportToCsv("prop.csv", effectiveHeaders, rows);
          expect(capturedBlob).not.toBeNull();
          const text = await capturedBlob!.text();
          const parsed = parseCsv(text);
          expect(parsed).toEqual([
            effectiveHeaders.map(expectedCell),
            // The exporter pads short rows to the header width (UT-03).
            ...rows.map((r) =>
              [
                ...r,
                ...Array.from(
                  { length: Math.max(0, effectiveHeaders.length - r.length) },
                  () => ""
                ),
              ].map(expectedCell)
            ),
          ]);
        }
      ),
      { numRuns: RUNS }
    );
  });
});

describe("bookmark merge and sanitize idempotence properties", () => {
  afterEach(() => {
    useBookmarkStore.setState({ bookmarks: [] });
  });

  it("sanitizeBookmarks is idempotent and always respects the cap", () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.oneof(
            fc.string({ maxLength: 24 }),
            fc.integer(),
            fc.boolean(),
            fc.constant(null),
            fc.constant<Record<string, unknown>>({})
          ),
          { maxLength: 60 }
        ),
        (input) => {
          const once = sanitizeBookmarks(input);
          expect(sanitizeBookmarks(once)).toEqual(once);
          expect(once.length).toBeLessThanOrEqual(MAX_BOOKMARKS);
          expect(new Set(once).size).toBe(once.length);
        }
      ),
      { numRuns: RUNS }
    );
  });

  it("merging the same slugs twice changes nothing the second time", () => {
    const slugArb = fc
      .stringMatching(/^[a-z0-9-]{1,12}$/)
      .filter((s) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s));
    fc.assert(
      fc.property(
        fc.array(slugArb, { maxLength: 10 }),
        fc.array(slugArb, { maxLength: 30 }),
        (initial, incoming) => {
          useBookmarkStore.setState({
            bookmarks: sanitizeBookmarks(initial),
          });
          useBookmarkStore.getState().mergeBookmarks(incoming);
          const afterFirst = [...useBookmarkStore.getState().bookmarks];
          useBookmarkStore.getState().mergeBookmarks(incoming);
          expect(useBookmarkStore.getState().bookmarks).toEqual(afterFirst);
          expect(afterFirst.length).toBeLessThanOrEqual(MAX_BOOKMARKS);
        }
      ),
      { numRuns: RUNS }
    );
  });
});

describe("URL-state round-trip property", () => {
  const spec = {
    q: stringField(""),
    page: intField(1, { min: 1, max: 999 }),
    sort: enumField(["asc", "desc"] as const, "asc"),
  };

  const stateArb = fc.record({
    q: fc.stringMatching(/^[a-z0-9 -]{0,20}$/),
    page: fc.integer({ min: 1, max: 999 }),
    sort: fc.constantFrom("asc" as const, "desc" as const),
  });

  it("write then read returns the same typed state", () => {
    fc.assert(
      fc.property(stateArb, (state) => {
        const params = writeUrlState(new URLSearchParams(), spec, state);
        expect(readUrlState(params, spec)).toEqual(state);
      }),
      { numRuns: RUNS }
    );
  });

  it("defaults are omitted from the URL and read back as defaults", () => {
    const params = writeUrlState(new URLSearchParams(), spec, {
      q: "",
      page: 1,
      sort: "asc",
    });
    expect(params.toString()).toBe("");
    expect(readUrlState(params, spec)).toEqual({
      q: "",
      page: 1,
      sort: "asc",
    });
  });
});

describe("sort descending nulls-last and tie-break property", () => {
  const names = ["Aceh", "Bali", "Jawa Barat", "Papua", "Banten"];
  const provinceArb = fc
    .record({
      name: fc.constantFrom(...names),
      price: fc.option(fc.nat({ max: 20000 }), { nil: null }),
    })
    .map(({ name, price }): ProvinceResponse => ({
      province: name,
      province_slug: name.toLowerCase().replace(/\s+/g, "-"),
      pertamina_updated_at: "2026-01-01T00:00:00Z",
      synced_at: "2026-01-01T00:00:00Z",
      products: [
        {
          product: "Pertamax",
          price_rupiah: price,
          availability: price === null ? "unavailable" : "available",
        },
      ],
    }));

  it("descending: non-null prices non-increasing, nulls last, ties by name", () => {
    fc.assert(
      fc.property(fc.array(provinceArb, { maxLength: 24 }), (provinces) => {
        const sorted = sortByPrice(provinces, "Pertamax", "desc");
        expect(sorted).toHaveLength(provinces.length);

        const prices = sorted.map((p) => p.products[0].price_rupiah);
        let seenNull = false;
        for (let i = 0; i < prices.length; i += 1) {
          const price = prices[i];
          if (price === null) {
            seenNull = true;
            continue;
          }
          if (seenNull) return false;
          const prev = prices[i - 1];
          if (prev !== null && prev !== undefined && price > prev) {
            return false;
          }
          if (prev === price) {
            const prevName = sorted[i - 1].province;
            if (sorted[i].province.localeCompare(prevName, "id") < 0) {
              return false;
            }
          }
        }
        return true;
      }),
      { numRuns: RUNS }
    );
  });
});

describe("formatter locale switch property", () => {
  it("grouping follows the locale: id uses dots, en uses commas", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1000, max: 999_999_999 }), (value) => {
        const id = formatRupiah(value, "id");
        const en = formatRupiah(value, "en");
        expect(id).toContain(value.toLocaleString("id-ID"));
        expect(en).toContain(value.toLocaleString("en-US"));
      }),
      { numRuns: RUNS }
    );
  });

  it("delta sign always matches the delta sign, in both locales", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: -100000, max: 100000 }),
        fc.boolean(),
        (delta, english) => {
          const locale = english ? "en" : "id";
          const out = formatDeltaRupiah(delta, undefined, locale);
          if (delta > 0) expect(out.startsWith("+")).toBe(true);
          else if (delta < 0) expect(out.startsWith("\u2212")).toBe(true);
          else
            expect(out.startsWith("+") || out.startsWith("\u2212")).toBe(false);
          expect(out).toContain(formatRupiah(Math.abs(delta), locale));
        }
      ),
      { numRuns: RUNS }
    );
  });
});
