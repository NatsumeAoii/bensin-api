import { describe, it, expect } from "vitest";
import {
  isReservedSlug,
  isValidSlug,
  productSlug,
  RESERVED_SLUGS,
  slugify,
} from "@/utils/slug";

describe("isValidSlug", () => {
  it("accepts simple lowercase alphanumeric slugs", () => {
    expect(isValidSlug("jakarta")).toBe(true);
    expect(isValidSlug("jawa-barat")).toBe(true);
    expect(isValidSlug("dki-jakarta")).toBe(true);
    expect(isValidSlug("nusa-tenggara-timur")).toBe(true);
  });

  it("accepts slugs with digits", () => {
    expect(isValidSlug("region1")).toBe(true);
    expect(isValidSlug("area-51")).toBe(true);
    expect(isValidSlug("123")).toBe(true);
  });

  it("rejects undefined", () => {
    expect(isValidSlug(undefined)).toBe(false);
  });

  it("rejects empty string", () => {
    expect(isValidSlug("")).toBe(false);
  });

  it("rejects slugs with uppercase letters", () => {
    expect(isValidSlug("Jakarta")).toBe(false);
    expect(isValidSlug("JAWA-BARAT")).toBe(false);
  });

  it("rejects slugs with leading or trailing hyphens", () => {
    expect(isValidSlug("-jakarta")).toBe(false);
    expect(isValidSlug("jakarta-")).toBe(false);
    expect(isValidSlug("-")).toBe(false);
  });

  it("rejects slugs with consecutive hyphens", () => {
    expect(isValidSlug("jawa--barat")).toBe(false);
  });

  it("rejects slugs with special characters", () => {
    expect(isValidSlug("jawa barat")).toBe(false);
    expect(isValidSlug("jawa_barat")).toBe(false);
    expect(isValidSlug("jawa/barat")).toBe(false);
    expect(isValidSlug("../etc/passwd")).toBe(false);
    expect(isValidSlug("<script>")).toBe(false);
  });

  it("rejects slugs exceeding 100 characters", () => {
    const longSlug = "a".repeat(101);
    expect(isValidSlug(longSlug)).toBe(false);
  });

  it("accepts slugs at exactly 100 characters", () => {
    const slug = "a".repeat(100);
    expect(isValidSlug(slug)).toBe(true);
  });
});

describe("slugify (UT-19)", () => {
  it("turns user titles into valid slugs", () => {
    expect(slugify("My View #1")).toBe("my-view-1");
    expect(isValidSlug(slugify("My View #1"))).toBe(true);
    expect(slugify("Harga  BBM   di   Jawa Barat!")).toBe(
      "harga-bbm-di-jawa-barat"
    );
  });

  it("strips diacritics and collapses punctuation runs", () => {
    expect(slugify("Café — Déjà Vu")).toBe("cafe-deja-vu");
    expect(slugify("a/b\\c:d")).toBe("a-b-c-d");
  });

  it("never returns an empty slug", () => {
    expect(slugify("")).toBe("item");
    expect(slugify("!!!")).toBe("item");
    expect(isValidSlug(slugify(""))).toBe(true);
  });

  it("caps output at 100 characters on a segment boundary", () => {
    const long = slugify(`${"word ".repeat(40)}end`);
    expect(long.length).toBeLessThanOrEqual(100);
    expect(long.endsWith("-")).toBe(false);
    expect(isValidSlug(long)).toBe(true);
  });
});

describe("reserved slugs (UT-19)", () => {
  it("reserves top-level route segments", () => {
    for (const slug of ["provinsi", "nasional", "lokasi", "harga", "api"]) {
      expect(isReservedSlug(slug)).toBe(true);
      expect(RESERVED_SLUGS.has(slug)).toBe(true);
    }
  });

  it("does not reserve ordinary user slugs", () => {
    expect(isReservedSlug("my-view")).toBe(false);
    expect(isReservedSlug("jawa-barat")).toBe(false);
  });
});

describe("slugify / productSlug", () => {
  it("slugifies canonical product names", () => {
    expect(productSlug("PERTAMAX TURBO")).toBe("pertamax-turbo");
    expect(productSlug("PERTAMAX GREEN 95")).toBe("pertamax-green-95");
    expect(productSlug("BioSolar  Non-Subsidi")).toBe("biosolar-non-subsidi");
  });

  it("strips diacritics and collapses separator runs", () => {
    expect(slugify("  Café   Déjà Vu! ")).toBe("cafe-deja-vu");
  });

  it("falls back to 'item' when nothing alphanumeric remains", () => {
    expect(slugify("!!!")).toBe("item");
    expect(isValidSlug(slugify("My View #1"))).toBe(true);
    expect(slugify("My View #1")).toBe("my-view-1");
  });
});
