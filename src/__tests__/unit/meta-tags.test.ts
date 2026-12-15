import { describe, it, expect, afterEach, beforeAll, beforeEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useMetaTags } from "@/utils/meta-tags";
import { useLocaleStore } from "@/app/stores/locale-store";
import { loadEnglishDictionary } from "@/i18n/translations";

beforeAll(async () => {
  await loadEnglishDictionary();
});

function setLocale(locale: "id" | "en") {
  act(() => {
    useLocaleStore.setState({ locale });
  });
}

describe("useMetaTags", () => {
  beforeEach(() => {
    setLocale("id");
  });

  afterEach(() => {
    document
      .querySelectorAll('meta[property^="og:"]')
      .forEach((el) => el.remove());
    document
      .querySelectorAll('meta[name^="twitter:"]')
      .forEach((el) => el.remove());
    document
      .querySelectorAll('meta[name="description"], meta[name="robots"]')
      .forEach((el) => el.remove());
    document
      .querySelectorAll('link[rel="canonical"]')
      .forEach((el) => el.remove());
    document.title = "";
    setLocale("id");
  });

  it("sets OG tags and the standard meta description on mount", () => {
    renderHook(() =>
      useMetaTags({ title: "Test Title", description: "Test desc" })
    );

    const ogTitle = document.head.querySelector<HTMLMetaElement>(
      'meta[property="og:title"]'
    );
    expect(ogTitle!.content).toContain("Test Title");

    const ogDesc = document.head.querySelector<HTMLMetaElement>(
      'meta[property="og:description"]'
    );
    expect(ogDesc!.content).toBe("Test desc");

    const metaDesc = document.head.querySelector<HTMLMetaElement>(
      'meta[name="description"]'
    );
    expect(metaDesc!.content).toBe("Test desc");
  });

  it("uses summary card without an image and large card with one", () => {
    const first = renderHook(() => useMetaTags({ title: "Test" }));
    expect(
      document.head.querySelector<HTMLMetaElement>('meta[name="twitter:card"]')!
        .content
    ).toBe("summary");
    first.unmount();

    renderHook(() =>
      useMetaTags({ title: "Test", image: "https://example.com/og.png" })
    );
    expect(
      document.head.querySelector<HTMLMetaElement>('meta[name="twitter:card"]')!
        .content
    ).toBe("summary_large_image");
    expect(
      document.head.querySelector<HTMLMetaElement>('meta[property="og:image"]')!
        .content
    ).toBe("https://example.com/og.png");
  });

  it("sets document title as the single authority", () => {
    renderHook(() => useMetaTags({ title: "My Page" }));
    expect(document.title).toBe("My Page — Pertamindex");
  });

  it("derives og:url and canonical from path by default", () => {
    renderHook(() => useMetaTags({ title: "Aceh", path: "/provinsi/aceh" }));

    const ogUrl = document.head.querySelector<HTMLMetaElement>(
      'meta[property="og:url"]'
    );
    expect(ogUrl!.content).toBe(`${window.location.origin}/provinsi/aceh/`);

    const canonical = document.head.querySelector<HTMLLinkElement>(
      'link[rel="canonical"]'
    );
    expect(canonical?.getAttribute("href")).toBe(ogUrl!.content);
  });

  it("preserves a canonical owned by useCanonicalUrl when no path is passed", () => {
    const link = document.createElement("link");
    link.rel = "canonical";
    link.href = `${window.location.origin}/nasional/`;
    document.head.appendChild(link);

    renderHook(() => useMetaTags({ title: "Nasional" }));

    expect(
      document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')!
        .href
    ).toBe(`${window.location.origin}/nasional/`);
    expect(
      document.head.querySelector<HTMLMetaElement>('meta[property="og:url"]')!
        .content
    ).toBe(`${window.location.origin}/nasional/`);
  });

  it("still honours an explicit url over path", () => {
    renderHook(() =>
      useMetaTags({ title: "Test", url: "https://example.com", path: "/harga" })
    );
    expect(
      document.head.querySelector<HTMLMetaElement>('meta[property="og:url"]')!
        .content
    ).toBe("https://example.com");
  });

  it("uses a locale-aware default description", () => {
    setLocale("en");
    renderHook(() => useMetaTags({ title: "Test" }));
    const metaDesc = document.head.querySelector<HTMLMetaElement>(
      'meta[name="description"]'
    );
    expect(metaDesc!.content).toContain("Latest Indonesian fuel prices");
    expect(
      document.head.querySelector<HTMLMetaElement>(
        'meta[property="og:locale"]'
      )!.content
    ).toBe("en_US");
  });

  it("emits robots noindex when requested", () => {
    renderHook(() => useMetaTags({ title: "Missing", noindex: true }));
    expect(
      document.head.querySelector<HTMLMetaElement>('meta[name="robots"]')!
        .content
    ).toBe("noindex, follow");
  });

  it("cleans up on unmount", () => {
    document.title = "Before";
    const { unmount } = renderHook(() => useMetaTags({ title: "Temp" }));
    unmount();
    expect(document.title).toBe("Before");
    expect(document.head.querySelector('meta[property="og:url"]')).toBeNull();
    expect(document.head.querySelector('link[rel="canonical"]')).toBeNull();
  });
});
