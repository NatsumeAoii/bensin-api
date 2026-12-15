import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { filterByName, filterProvinces } from "@/features/search/search";
import { formatDateOnly, formatSyncTime, parseDateOnly } from "@/utils/date";
import { sortByPrice } from "@/utils/sort";
import {
  datasetSchema,
  useJsonLd,
  webPageSchema,
} from "@/utils/structured-data";
import { useLocaleStore } from "@/app/stores/locale-store";
import { useThemeStore } from "@/app/stores/theme-store";
import type { IndexProvinceEntry, ProvinceResponse } from "@/types/fuels/api";

/**
 * TST-13 regression tests: one named test per bug fixed across the
 * architecture pass (search whitespace, invalid/future dates, sort
 * tie-break, meta/JSON-LD idempotence, theme OS listener, locale
 * detection chain, bookmark cap-at-read in persistence.test.ts).
 */

describe("search whitespace and aliases (UT-18)", () => {
  const provinces: IndexProvinceEntry[] = [
    {
      name: "Jawa Barat",
      slug: "jawa-barat",
      path: "/v1/provinsi/jawa-barat.json",
      pertamina_updated_at: "2026-01-01T00:00:00Z",
      synced_at: "2026-01-01T00:00:00Z",
      products_count: 9,
      file_size_bytes: 10,
    },
    {
      name: "Daerah Istimewa Yogyakarta",
      slug: "daerah-istimewa-yogyakarta",
      path: "/v1/provinsi/daerah-istimewa-yogyakarta.json",
      pertamina_updated_at: "2026-01-01T00:00:00Z",
      synced_at: "2026-01-01T00:00:00Z",
      products_count: 9,
      file_size_bytes: 10,
    },
  ];

  it("whitespace-only query returns all items instead of none", () => {
    expect(filterProvinces(provinces, "   ")).toEqual(provinces);
    expect(filterByName(provinces, (p) => p.name, "\t\n ")).toEqual(provinces);
  });

  it("alias query jogja finds Yogyakarta", () => {
    const result = filterProvinces(provinces, "jogja");
    expect(result.map((p) => p.slug)).toEqual(["daerah-istimewa-yogyakarta"]);
  });
});

describe("date guards (UT-04, S63)", () => {
  const now = new Date("2026-06-15T12:00:00Z");

  it("invalid ISO renders a localized unknown label, never Invalid Date", () => {
    const id = formatSyncTime("bukan-tanggal", now, "id");
    const en = formatSyncTime("bukan-tanggal", now, "en");
    expect(id).toBe("Tanggal tidak diketahui");
    expect(en).toBe("Unknown date");
    expect(id).not.toContain("Invalid");
  });

  it("future timestamps clamp to now instead of a negative relative time", () => {
    const future = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
    const result = formatSyncTime(future.toISOString(), now, "id");
    expect(result).toContain("detik");
    expect(result).not.toMatch(/hari/);
  });

  it("date-only values parse as UTC calendar dates in any timezone", () => {
    const parsed = parseDateOnly("2026-06-01");
    expect(parsed).not.toBeNull();
    expect(parsed!.getUTCDate()).toBe(1);
    expect(formatDateOnly("2026-06-01", "id")).toContain("1 Juni 2026");
  });

  it("impossible calendar dates are rejected, not rolled over", () => {
    expect(parseDateOnly("2026-02-31")).toBeNull();
    expect(formatDateOnly("2026-02-31", "id")).toBe("Tanggal tidak diketahui");
  });
});

describe("sort tie-break and nulls (UT-20)", () => {
  function province(name: string, price: number | null): ProvinceResponse {
    return {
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
    };
  }

  const input = [
    province("Jawa Barat", 10000),
    province("Bali", 10000),
    province("Aceh", 10000),
    province("Papua", null),
  ];

  it("equal prices tie-break by province name ascending in both directions", () => {
    const asc = sortByPrice(input, "Pertamax", "asc").map((p) => p.province);
    const desc = sortByPrice(input, "Pertamax", "desc").map((p) => p.province);
    expect(asc).toEqual(["Aceh", "Bali", "Jawa Barat", "Papua"]);
    expect(desc).toEqual(["Aceh", "Bali", "Jawa Barat", "Papua"]);
  });

  it("null prices stay last when sorting descending", () => {
    const input2 = [
      province("Aceh", 9000),
      province("Papua", null),
      province("Bali", 12000),
    ];
    const desc = sortByPrice(input2, "Pertamax", "desc").map((p) => p.province);
    expect(desc).toEqual(["Bali", "Aceh", "Papua"]);
  });
});

describe("JSON-LD idempotence (S04, UT-13)", () => {
  afterEach(() => {
    document
      .querySelectorAll('script[type="application/ld+json"]')
      .forEach((el) => el.remove());
  });

  it("does not replace the script node when an equal schema is re-rendered", () => {
    const { rerender } = renderHook(
      ({ schema }: { schema: Record<string, unknown> }) => useJsonLd(schema),
      { initialProps: { schema: { "@type": "WebPage", name: "A" } } }
    );
    const first = document.querySelector('script[type="application/ld+json"]');
    expect(first).not.toBeNull();

    // New object identity, same content: the node must survive untouched.
    rerender({ schema: { "@type": "WebPage", name: "A" } });
    const after = document.querySelectorAll(
      'script[type="application/ld+json"]'
    );
    expect(after).toHaveLength(1);
    expect(after[0]).toBe(first);
  });

  it("dataset description meets the 50 character minimum for short names", () => {
    const schema = datasetSchema("Aceh", "aceh");
    const description = schema.description as string;
    expect(description.length).toBeGreaterThanOrEqual(50);
    expect(description.length).toBeLessThanOrEqual(5000);
    expect(new URL(schema.url as string).pathname).toContain("/provinsi/aceh");
  });

  it("webPageSchema builds the canonical route URL without query or hash", () => {
    const schema = webPageSchema("Perubahan", { path: "/perubahan" });
    const url = new URL(schema.url as string);
    expect(url.search).toBe("");
    expect(url.hash).toBe("");
    expect(url.pathname).toContain("/perubahan");
    // The bare call must not leak the current query string either.
    window.history.pushState({}, "", "/perubahan?tab=minggu#atas");
    const bare = new URL(webPageSchema("Perubahan").url as string);
    expect(bare.search).toBe("");
    expect(bare.hash).toBe("");
    window.history.pushState({}, "", "/");
  });
});

describe("locale detection chain (ST-04)", () => {
  beforeEach(() => {
    useLocaleStore.setState({ locale: "id", explicit: false });
    localStorage.clear();
    window.history.pushState({}, "", "/");
  });

  afterEach(() => {
    window.history.pushState({}, "", "/");
    vi.restoreAllMocks();
  });

  function setLanguages(languages: string[]) {
    Object.defineProperty(navigator, "languages", {
      value: languages,
      configurable: true,
    });
    Object.defineProperty(navigator, "language", {
      value: languages[0] ?? "id-ID",
      configurable: true,
    });
  }

  it("explicit id entry beats an earlier en entry in navigator.languages", () => {
    setLanguages(["en-US", "id-ID"]);
    useLocaleStore.getState().initLocale();
    expect(useLocaleStore.getState().locale).toBe("id");
  });

  it("first en entry wins when no id entry exists", () => {
    setLanguages(["fr-FR", "en-GB"]);
    useLocaleStore.getState().initLocale();
    expect(useLocaleStore.getState().locale).toBe("en");
  });

  it("?lang= beats the stored locale and is pinned explicit", () => {
    localStorage.setItem(
      "bbm-locale",
      JSON.stringify({
        state: { locale: "id", explicit: true },
        version: 1,
      })
    );
    window.history.pushState({}, "", "/?lang=en");
    useLocaleStore.getState().initLocale();
    expect(useLocaleStore.getState().locale).toBe("en");
    expect(useLocaleStore.getState().explicit).toBe(true);
  });
});

describe("theme OS listener (ST-05)", () => {
  type ChangeHandler = (event: { matches: boolean }) => void;
  const handlers = new Set<ChangeHandler>();
  let osDark = false;

  beforeEach(() => {
    handlers.clear();
    osDark = false;
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query.includes("dark") ? osDark : false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn((_event: string, handler: ChangeHandler) => {
        handlers.add(handler);
      }),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(() => false),
    })) as unknown as typeof window.matchMedia;
    useThemeStore.setState({ theme: "light", mode: "system" });
    localStorage.clear();
    document.documentElement.classList.remove("dark");
  });

  it("follows OS changes in system mode and stops after an explicit choice", () => {
    useThemeStore.getState().initTheme();
    expect(useThemeStore.getState().mode).toBe("system");
    osDark = true;
    handlers.forEach((h) => h({ matches: true }));
    expect(useThemeStore.getState().theme).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);

    useThemeStore.getState().setTheme("light");
    handlers.forEach((h) => h({ matches: true }));
    expect(useThemeStore.getState().theme).toBe("light");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });
});
