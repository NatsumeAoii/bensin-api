import { describe, it, expect } from "vitest";
import { createLocaleFormatters, localeTag } from "@/i18n/formatters";

describe("localeTag", () => {
  it("maps app locales to BCP 47 tags", () => {
    expect(localeTag("id")).toBe("id-ID");
    expect(localeTag("en")).toBe("en-US");
  });
});

describe("createLocaleFormatters", () => {
  const id = createLocaleFormatters("id");
  const en = createLocaleFormatters("en");

  it("formats numbers with locale grouping", () => {
    expect(id.number(1234567)).toBe("1.234.567");
    expect(en.number(1234567)).toBe("1,234,567");
  });

  it("formats IDR currency per locale", () => {
    expect(id.currency(12600)).toBe("Rp 12.600");
    expect(en.currency(12600)).toBe("IDR 12,600");
  });

  it("formats dates per locale", () => {
    const value = new Date(2026, 11, 5);
    expect(
      en.date(value, { month: "short", day: "numeric", year: "numeric" })
    ).toBe("Dec 5, 2026");
    expect(
      id.date(value, { day: "numeric", month: "short", year: "numeric" })
    ).toContain("2026");
  });

  it("formats relative time and lists per locale", () => {
    expect(en.relative(-1, "day")).toBe("1 day ago");
    expect(en.list(["a", "b", "c"])).toBe("a, b, and c");
  });

  it("exposes plural categories (I18N-04)", () => {
    expect(en.pluralCategory(1)).toBe("one");
    expect(en.pluralCategory(2)).toBe("other");
    expect(id.pluralCategory(1)).toBe("other");
  });

  it("returns a stable cached instance per locale", () => {
    expect(createLocaleFormatters("en")).toBe(en);
    expect(createLocaleFormatters("id")).toBe(id);
  });
});
