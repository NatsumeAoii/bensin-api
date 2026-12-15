import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  useLocaleStore,
  resolveLocaleFromLanguages,
} from "@/app/stores/locale-store";

function setNavigatorLanguages(languages: string[], language?: string) {
  Object.defineProperty(navigator, "languages", {
    value: languages,
    configurable: true,
  });
  Object.defineProperty(navigator, "language", {
    value: language ?? languages[0] ?? "id-ID",
    configurable: true,
  });
}

describe("Locale Store", () => {
  beforeEach(() => {
    useLocaleStore.setState({
      locale: "id",
      explicit: false,
      persistError: false,
    });
    localStorage.clear();
    // Deterministic browser-language baseline; individual tests override.
    setNavigatorLanguages(["id-ID"]);
    window.history.replaceState(null, "", "/");
  });

  afterEach(() => {
    window.history.replaceState(null, "", "/");
  });

  describe("initLocale", () => {
    it("defaults to 'id' when localStorage is empty and navigator is not English", () => {
      Object.defineProperty(navigator, "language", {
        value: "id-ID",
        configurable: true,
      });

      useLocaleStore.getState().initLocale();

      expect(useLocaleStore.getState().locale).toBe("id");
    });

    it("detects English from navigator.language", () => {
      setNavigatorLanguages(["en-US"]);

      useLocaleStore.getState().initLocale();

      expect(useLocaleStore.getState().locale).toBe("en");
    });

    it("restores stored locale from localStorage", () => {
      localStorage.setItem("bbm-locale", "en");

      useLocaleStore.getState().initLocale();

      expect(useLocaleStore.getState().locale).toBe("en");
    });

    it("prefers stored locale over navigator detection", () => {
      localStorage.setItem("bbm-locale", "id");
      Object.defineProperty(navigator, "language", {
        value: "en-US",
        configurable: true,
      });

      useLocaleStore.getState().initLocale();

      expect(useLocaleStore.getState().locale).toBe("id");
    });

    it("falls back to 'id' for invalid stored value", () => {
      localStorage.setItem("bbm-locale", "fr");
      Object.defineProperty(navigator, "language", {
        value: "id-ID",
        configurable: true,
      });

      useLocaleStore.getState().initLocale();

      expect(useLocaleStore.getState().locale).toBe("id");
    });

    it("migrates a legacy bare value to the v1 envelope on init", () => {
      localStorage.setItem("bbm-locale", "en");

      useLocaleStore.getState().initLocale();

      const stored = JSON.parse(localStorage.getItem("bbm-locale")!);
      expect(stored.version).toBe(1);
      expect(stored.state).toEqual({ locale: "en", explicit: true });
    });

    it("does not pin the navigator-detected locale as explicit", () => {
      Object.defineProperty(navigator, "language", {
        value: "id-ID",
        configurable: true,
      });
      useLocaleStore.getState().initLocale();

      const stored = JSON.parse(localStorage.getItem("bbm-locale")!);
      expect(stored.state.locale).toBeUndefined();
      expect(stored.state.explicit).toBe(false);
    });
  });

  describe("setLocale", () => {
    it("sets locale and persists to localStorage", () => {
      useLocaleStore.getState().setLocale("en");

      expect(useLocaleStore.getState().locale).toBe("en");
      const stored = JSON.parse(localStorage.getItem("bbm-locale")!);
      expect(stored.state).toEqual({ locale: "en", explicit: true });
    });

    it("toggles from id to en", () => {
      useLocaleStore.setState({ locale: "id" });

      useLocaleStore.getState().setLocale("en");

      expect(useLocaleStore.getState().locale).toBe("en");
    });

    it("toggles from en to id", () => {
      useLocaleStore.setState({ locale: "en" });

      useLocaleStore.getState().setLocale("id");

      expect(useLocaleStore.getState().locale).toBe("id");
    });

    it("swallows localStorage write failures silently", () => {
      vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
        throw new DOMException("QuotaExceededError");
      });

      expect(() => useLocaleStore.getState().setLocale("en")).not.toThrow();
      expect(useLocaleStore.getState().locale).toBe("en");

      vi.mocked(Storage.prototype.setItem).mockRestore();
    });
  });

  describe("corrupted storage", () => {
    it("handles corrupted JSON-like values gracefully", () => {
      localStorage.setItem("bbm-locale", '{"broken": true}');
      Object.defineProperty(navigator, "language", {
        value: "id-ID",
        configurable: true,
      });

      useLocaleStore.getState().initLocale();

      expect(useLocaleStore.getState().locale).toBe("id");
    });

    it("handles empty string in localStorage", () => {
      localStorage.setItem("bbm-locale", "");
      Object.defineProperty(navigator, "language", {
        value: "id-ID",
        configurable: true,
      });

      useLocaleStore.getState().initLocale();

      expect(useLocaleStore.getState().locale).toBe("id");
    });
  });

  describe("detection chain (ST-04)", () => {
    it("explicit id anywhere in languages beats an earlier en entry", () => {
      expect(resolveLocaleFromLanguages(["en-US", "id-ID"])).toBe("id");
      expect(resolveLocaleFromLanguages(["en-GB", "fr-FR", "id"])).toBe("id");
    });

    it("falls to English when no Indonesian entry exists", () => {
      expect(resolveLocaleFromLanguages(["fr-FR", "en-GB"])).toBe("en");
      expect(resolveLocaleFromLanguages(["EN-us"])).toBe("en");
    });

    it("defaults to Indonesian for unrelated languages and empty lists", () => {
      expect(resolveLocaleFromLanguages(["fr-FR", "de-DE"])).toBe("id");
      expect(resolveLocaleFromLanguages([])).toBe("id");
    });

    it("initLocale applies the languages chain end-to-end", () => {
      setNavigatorLanguages(["en-US", "id-ID"], "en-US");

      useLocaleStore.getState().initLocale();

      expect(useLocaleStore.getState().locale).toBe("id");
    });

    it("?lang=en wins over a stored Indonesian choice and pins it", () => {
      localStorage.setItem("bbm-locale", "id");
      window.history.replaceState(null, "", "/?lang=en");

      useLocaleStore.getState().initLocale();

      expect(useLocaleStore.getState().locale).toBe("en");
      expect(useLocaleStore.getState().explicit).toBe(true);
    });

    it("?lang=id wins over a stored English choice", () => {
      localStorage.setItem("bbm-locale", "en");
      window.history.replaceState(null, "", "/?lang=id");

      useLocaleStore.getState().initLocale();

      expect(useLocaleStore.getState().locale).toBe("id");
    });

    it("ignores an invalid ?lang= value", () => {
      window.history.replaceState(null, "", "/?lang=fr");

      useLocaleStore.getState().initLocale();

      expect(useLocaleStore.getState().locale).toBe("id");
    });
  });
});
