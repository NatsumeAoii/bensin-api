import { describe, it, expect, afterEach } from "vitest";
import { renderHook } from "@testing-library/react";
import {
  breadcrumbListSchema,
  datasetSchema,
  nationalDatasetSchema,
  useJsonLd,
  webPageSchema,
  websiteSchema,
} from "@/utils/structured-data";

describe("useJsonLd", () => {
  afterEach(() => {
    document
      .querySelectorAll('script[type="application/ld+json"]')
      .forEach((el) => el.remove());
  });

  it("injects script tag on mount", () => {
    renderHook(() => useJsonLd(websiteSchema()));

    const scripts = document.head.querySelectorAll(
      'script[type="application/ld+json"]'
    );
    expect(scripts.length).toBe(1);
  });

  it("contains valid JSON", () => {
    renderHook(() => useJsonLd(websiteSchema()));

    const script = document.head.querySelector(
      'script[type="application/ld+json"]'
    );
    const parsed = JSON.parse(script!.textContent!);
    expect(parsed["@type"]).toBe("WebSite");
  });

  it("keeps the same script node across rerenders with equal content (UT-13)", () => {
    const { rerender } = renderHook(() => useJsonLd(websiteSchema()));
    const first = document.head.querySelector(
      'script[type="application/ld+json"]'
    );

    rerender();
    rerender();

    const after = document.head.querySelectorAll(
      'script[type="application/ld+json"]'
    );
    expect(after.length).toBe(1);
    expect(after[0]).toBe(first);
  });

  it("removes script on unmount", () => {
    const { unmount } = renderHook(() => useJsonLd(websiteSchema()));
    unmount();

    const scripts = document.head.querySelectorAll(
      'script[type="application/ld+json"]'
    );
    expect(scripts.length).toBe(0);
  });

  it("does nothing when schema is null", () => {
    renderHook(() => useJsonLd(null));

    const scripts = document.head.querySelectorAll(
      'script[type="application/ld+json"]'
    );
    expect(scripts.length).toBe(0);
  });
});

describe("schema generators", () => {
  it("websiteSchema returns correct type", () => {
    const schema = websiteSchema();
    expect(schema["@type"]).toBe("WebSite");
    expect(schema.name).toBe("Pertamindex");
  });

  it("datasetSchema includes province name, URL, distribution, and a 50+ char description", () => {
    const schema = datasetSchema("Aceh", "aceh", {
      temporalCoverage: "2026-09-02",
    });
    expect(schema["@type"]).toBe("Dataset");
    expect(schema.name).toContain("Aceh");
    expect(String(schema.description).length).toBeGreaterThanOrEqual(50);
    expect(String(schema.url)).toContain("/provinsi/aceh/");

    const distribution = schema.distribution as Array<Record<string, unknown>>;
    expect(distribution[0]["@type"]).toBe("DataDownload");
    expect(distribution[0].encodingFormat).toBe("application/json");
    expect(String(distribution[0].contentUrl)).toContain(
      "/v1/provinsi/aceh.json"
    );

    expect(String(schema.license)).toContain("LICENSE");
    expect(schema.temporalCoverage).toBe("2026-09-02");
    expect(schema.inLanguage).toBe("id");
  });

  it("datasetSchema is locale-aware", () => {
    const schema = datasetSchema("Bali", "bali", { locale: "en" });
    expect(schema.inLanguage).toBe("en");
    expect(String(schema.description).length).toBeGreaterThanOrEqual(50);
    expect(String(schema.name)).toContain("Bali");
  });

  it("nationalDatasetSchema points at the national payload", () => {
    const schema = nationalDatasetSchema({ locale: "en" });
    expect(schema["@type"]).toBe("Dataset");
    expect(String(schema.url)).toContain("/nasional/");
    const distribution = schema.distribution as Array<Record<string, unknown>>;
    expect(
      distribution.some((entry) =>
        String(entry.contentUrl).includes("/v1/nasional.json")
      )
    ).toBe(true);
  });

  it("webPageSchema uses the canonical path, ignoring query and hash", () => {
    const schema = webPageSchema("Perbandingan", {
      path: "/nasional",
      locale: "id",
    });
    expect(schema["@type"]).toBe("WebPage");
    expect(schema.name).toBe("Perbandingan");
    expect(String(schema.url)).toContain("/nasional/");
    expect(String(schema.url)).not.toContain("?");
    expect(String(schema.url)).not.toContain("#");
    expect(schema.inLanguage).toBe("id");
  });

  it("breadcrumbListSchema numbers items and resolves paths", () => {
    const schema = breadcrumbListSchema([
      { name: "Beranda", path: "/" },
      { name: "Harga", path: "/harga" },
      { name: "Aceh" },
    ]);
    expect(schema["@type"]).toBe("BreadcrumbList");
    const items = schema.itemListElement as Array<Record<string, unknown>>;
    expect(items).toHaveLength(3);
    expect(items[0].position).toBe(1);
    expect(items[2].name).toBe("Aceh");
    expect(items[2].item).toBeUndefined();
  });
});
