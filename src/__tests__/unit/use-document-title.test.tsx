import { render } from "@testing-library/react";
import { describe, it, expect, afterEach } from "vitest";
import {
  buildCanonicalUrl,
  useCanonicalUrl,
  useDocumentTitle,
} from "@/utils/use-document-title";

function TitleSetter({ title }: { title: string | null }) {
  useDocumentTitle(title);
  return null;
}

function CanonicalSetter({ path }: { path: string | null }) {
  useCanonicalUrl(path);
  return null;
}

describe("useDocumentTitle", () => {
  afterEach(() => {
    document.title = "";
  });

  it("sets the document title with the base suffix", () => {
    render(<TitleSetter title="Daftar Provinsi" />);
    expect(document.title).toBe("Daftar Provinsi — BBM Indonesia");
  });

  it("uses the default title when given null", () => {
    render(<TitleSetter title={null} />);
    expect(document.title).toBe("Harga BBM Terkini — BBM Indonesia");
  });

  it("restores the default title on unmount", () => {
    const { unmount } = render(<TitleSetter title="Perbandingan Nasional" />);
    expect(document.title).toBe("Perbandingan Nasional — BBM Indonesia");

    unmount();
    expect(document.title).toBe("Harga BBM Terkini — BBM Indonesia");
  });

  it("updates the title when the prop changes", () => {
    const { rerender } = render(<TitleSetter title="Aceh" />);
    expect(document.title).toBe("Aceh — BBM Indonesia");

    rerender(<TitleSetter title="Bali" />);
    expect(document.title).toBe("Bali — BBM Indonesia");
  });
});

describe("buildCanonicalUrl", () => {
  it("preserves the GitHub Pages base path", () => {
    expect(
      buildCanonicalUrl("/provinsi/aceh", "/bensin-api/", "https://example.com")
    ).toBe("https://example.com/bensin-api/provinsi/aceh/");
  });

  it("maps the root route to the base path", () => {
    expect(buildCanonicalUrl("/", "/bensin-api/", "https://example.com")).toBe(
      "https://example.com/bensin-api/"
    );
  });

  it("works when the site is served from the domain root", () => {
    expect(buildCanonicalUrl("/harga", "/", "https://example.com")).toBe(
      "https://example.com/harga/"
    );
  });
});

describe("useCanonicalUrl", () => {
  afterEach(() => {
    document.head
      .querySelectorAll('link[rel="canonical"]')
      .forEach((link) => link.remove());
  });

  it("creates a canonical link for the current route", () => {
    render(<CanonicalSetter path="/harga" />);

    const link = document.head.querySelector<HTMLLinkElement>(
      'link[rel="canonical"]'
    );
    expect(link).not.toBeNull();
    expect(link?.getAttribute("href")).toBe(`${window.location.origin}/harga/`);
  });

  it("updates the link and removes it on unmount", () => {
    const { rerender, unmount } = render(<CanonicalSetter path="/harga" />);

    rerender(<CanonicalSetter path="/provinsi/aceh" />);
    expect(
      document.head
        .querySelector<HTMLLinkElement>('link[rel="canonical"]')
        ?.getAttribute("href")
    ).toBe(`${window.location.origin}/provinsi/aceh/`);

    unmount();
    expect(document.head.querySelector('link[rel="canonical"]')).toBeNull();
  });
});
