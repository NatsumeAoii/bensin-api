import { describe, it, expect, beforeAll, vi, afterEach } from "vitest";
import { idTranslations } from "@/i18n/id";
import { enTranslations } from "@/i18n/en";
import {
  loadEnglishDictionary,
  resolveTranslation,
  setEnglishDictionaryForTest,
  type TranslationKey,
} from "@/i18n/translations";

const translations = { id: idTranslations, en: enTranslations };

beforeAll(async () => {
  await loadEnglishDictionary();
});

describe("Translations", () => {
  const idKeys = Object.keys(translations.id) as TranslationKey[];
  const enKeys = Object.keys(translations.en) as TranslationKey[];

  it("has the same keys in both locales", () => {
    const idSet = new Set(idKeys);
    const enSet = new Set(enKeys);

    const missingInEn = idKeys.filter((k) => !enSet.has(k));
    const missingInId = enKeys.filter((k) => !idSet.has(k));

    expect(missingInEn).toEqual([]);
    expect(missingInId).toEqual([]);
  });

  it("has no orphan keys (keys in en but not in id)", () => {
    const idSet = new Set(idKeys);
    const orphans = enKeys.filter((k) => !idSet.has(k));
    expect(orphans).toEqual([]);
  });

  it("has matching interpolation params between locales", () => {
    const paramRegex = /\{(\w+)\}/g;

    for (const key of idKeys) {
      const idValue = translations.id[key];
      const enValue = (translations.en as Record<string, string>)[key];

      if (!enValue) continue;

      const idParams = [...idValue.matchAll(paramRegex)]
        .map((m) => m[1])
        .sort();
      const enParams = [...enValue.matchAll(paramRegex)]
        .map((m) => m[1])
        .sort();

      expect(idParams, `Param mismatch for key "${key}"`).toEqual(enParams);
    }
  });

  it("has no empty string values", () => {
    for (const key of idKeys) {
      expect(
        translations.id[key].trim().length,
        `Key "${key}" is empty in id locale`
      ).toBeGreaterThan(0);
    }
    for (const key of enKeys) {
      expect(
        (translations.en as Record<string, string>)[key].trim().length,
        `Key "${key}" is empty in en locale`
      ).toBeGreaterThan(0);
    }
  });

  it("does not contain the dead nav.map key (I18N-09)", () => {
    expect(idKeys).not.toContain("nav.map");
    expect(enKeys).not.toContain("nav.map");
  });
});

describe("resolveTranslation", () => {
  it("returns the value for a known key in the given locale", () => {
    expect(resolveTranslation("en", "nav.provinces")).toBe("Provinces");
  });

  it("returns the Indonesian value for a known key", () => {
    expect(resolveTranslation("id", "nav.provinces")).toBe("Provinsi");
  });

  it("interpolates parameters", () => {
    expect(resolveTranslation("id", "home.provinceCount", { count: 34 })).toBe(
      "34 Provinsi"
    );
  });

  it("interpolates parameters in English", () => {
    expect(resolveTranslation("en", "home.provinceCount", { count: 34 })).toBe(
      "34 Provinces"
    );
  });

  it("leaves unresolved params as literal {name}", () => {
    expect(resolveTranslation("id", "home.provinceCount", {})).toBe(
      "{count} Provinsi"
    );
  });

  it("returns the key itself when key is completely missing", () => {
    expect(resolveTranslation("id", "nonexistent.key" as TranslationKey)).toBe(
      "nonexistent.key"
    );
  });

  it("interpolates string params", () => {
    expect(
      resolveTranslation("id", "detail.updated", { time: "5 menit lalu" })
    ).toBe("Diperbarui 5 menit lalu");
  });
});

describe("plural handling (I18N-04)", () => {
  it("uses the singular form in English for count 1", () => {
    expect(resolveTranslation("en", "home.provinceCount", { count: 1 })).toBe(
      "1 Province"
    );
    expect(
      resolveTranslation("en", "national.provinceCount", { count: 1 })
    ).toBe("1 province");
  });

  it("uses the plural form in English for other counts", () => {
    expect(resolveTranslation("en", "home.provinceCount", { count: 2 })).toBe(
      "2 Provinces"
    );
    expect(
      resolveTranslation("en", "national.provinceCount", { count: 40 })
    ).toBe("40 provinces");
  });

  it("keeps Indonesian wording for count 1", () => {
    expect(resolveTranslation("id", "home.provinceCount", { count: 1 })).toBe(
      "1 Provinsi"
    );
  });
});

describe("dev warnings (I18N-05)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("warns once for a missing key", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    resolveTranslation("id", "missing.warning.probe" as TranslationKey);
    resolveTranslation("id", "missing.warning.probe" as TranslationKey);
    const calls = warn.mock.calls.filter(([message]) =>
      String(message).includes("missing.warning.probe")
    );
    expect(calls).toHaveLength(1);
  });

  it("warns once for a missing interpolation param", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    resolveTranslation("id", "detail.updated", {});
    resolveTranslation("id", "detail.updated", {});
    const calls = warn.mock.calls.filter(([message]) =>
      String(message).includes('Missing parameter "time"')
    );
    expect(calls).toHaveLength(1);
  });
});

describe("lazy English dictionary (I18N-01)", () => {
  it("falls back to Indonesian before the EN chunk loads, then resolves English", async () => {
    setEnglishDictionaryForTest(null);
    expect(resolveTranslation("en", "nav.provinces")).toBe("Provinsi");

    await loadEnglishDictionary();
    expect(resolveTranslation("en", "nav.provinces")).toBe("Provinces");
  });
});
