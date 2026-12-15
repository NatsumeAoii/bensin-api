import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { useThemeStore } from "@/app/stores/theme-store";

describe("Theme Store", () => {
  const originalMatchMedia = window.matchMedia;

  beforeEach(() => {
    // Reset store state
    useThemeStore.setState({ theme: "light", mode: "light" });
    // Clear localStorage
    localStorage.clear();
    // Reset document class list
    document.documentElement.classList.remove("dark");
    // Provide a default matchMedia that returns light preference
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
  });

  afterEach(() => {
    window.matchMedia = originalMatchMedia;
    document.head
      .querySelectorAll('meta[name="theme-color"]')
      .forEach((meta) => meta.remove());
    vi.restoreAllMocks();
  });

  describe("initTheme", () => {
    it("applies stored 'dark' theme from localStorage", () => {
      localStorage.setItem("theme", "dark");

      useThemeStore.getState().initTheme();

      expect(useThemeStore.getState().theme).toBe("dark");
      expect(document.documentElement.classList.contains("dark")).toBe(true);
    });

    it("applies stored 'light' theme from localStorage", () => {
      localStorage.setItem("theme", "light");

      useThemeStore.getState().initTheme();

      expect(useThemeStore.getState().theme).toBe("light");
      expect(document.documentElement.classList.contains("dark")).toBe(false);
    });

    it("falls back to OS preference when localStorage has invalid value", () => {
      localStorage.setItem("theme", "invalid-value");
      // jsdom default: matchMedia returns false for prefers-color-scheme: dark
      // so OS preference is "light"

      useThemeStore.getState().initTheme();

      expect(useThemeStore.getState().theme).toBe("light");
      expect(document.documentElement.classList.contains("dark")).toBe(false);
    });

    it("falls back to OS preference when localStorage is empty", () => {
      useThemeStore.getState().initTheme();

      expect(useThemeStore.getState().theme).toBe("light");
    });

    it("falls back to OS dark preference when matchMedia matches dark", () => {
      // Mock matchMedia to report dark preference
      window.matchMedia = vi.fn().mockImplementation((query: string) => ({
        matches: query === "(prefers-color-scheme: dark)",
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }));

      useThemeStore.getState().initTheme();

      expect(useThemeStore.getState().theme).toBe("dark");
      expect(document.documentElement.classList.contains("dark")).toBe(true);
    });

    it("discards non-string values and falls back to OS preference", () => {
      // localStorage.getItem returns null for missing keys
      // This simulates localStorage returning null
      useThemeStore.getState().initTheme();

      expect(useThemeStore.getState().theme).toBe("light");
    });

    it("does not persist when falling back to OS preference", () => {
      // No stored value — init resolves via OS preference and must NOT write,
      // so later OS dark-mode changes keep being honored on subsequent visits.
      useThemeStore.getState().initTheme();

      expect(localStorage.getItem("bbm-theme")).toBeNull();
      expect(localStorage.getItem("theme")).toBeNull();
      expect(useThemeStore.getState().mode).toBe("system");
    });

    it("persists the stored value when one already exists", () => {
      localStorage.setItem("bbm-theme", "dark");

      useThemeStore.getState().initTheme();

      expect(localStorage.getItem("bbm-theme")).toBe("dark");
    });

    it("migrates the legacy 'theme' key to 'bbm-theme' once (ST-05)", () => {
      localStorage.setItem("theme", "dark");

      useThemeStore.getState().initTheme();

      expect(useThemeStore.getState().mode).toBe("dark");
      expect(useThemeStore.getState().theme).toBe("dark");
      expect(localStorage.getItem("bbm-theme")).toBe("dark");
      expect(localStorage.getItem("theme")).toBeNull();
    });
  });

  describe("system mode (ST-05)", () => {
    it("resolves system against the OS preference and persists the mode", () => {
      window.matchMedia = vi.fn().mockImplementation((query: string) => ({
        matches: query === "(prefers-color-scheme: dark)",
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }));

      useThemeStore.getState().setMode("system");

      expect(useThemeStore.getState().mode).toBe("system");
      expect(useThemeStore.getState().theme).toBe("dark");
      expect(document.documentElement.classList.contains("dark")).toBe(true);
      expect(localStorage.getItem("bbm-theme")).toBe("system");
    });

    it("applies OS changes live while on system, and ignores them otherwise", () => {
      let osDark = false;
      let changeHandler: (() => void) | null = null;
      window.matchMedia = vi.fn().mockImplementation((query: string) => ({
        matches: query.includes("dark") ? osDark : false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn((_event: string, cb: () => void) => {
          changeHandler = cb;
        }),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }));

      useThemeStore.getState().initTheme();
      expect(useThemeStore.getState().mode).toBe("system");
      expect(useThemeStore.getState().theme).toBe("light");

      osDark = true;
      (changeHandler as (() => void) | null)?.();
      expect(useThemeStore.getState().theme).toBe("dark");
      expect(document.documentElement.classList.contains("dark")).toBe(true);

      useThemeStore.getState().setMode("light");
      osDark = false;
      (changeHandler as (() => void) | null)?.();
      // Explicit mode: OS flips no longer apply.
      expect(useThemeStore.getState().theme).toBe("light");
      expect(document.documentElement.classList.contains("dark")).toBe(false);
    });
  });

  describe("setTheme", () => {
    it("sets dark theme and applies dark class", () => {
      useThemeStore.getState().setTheme("dark");

      expect(useThemeStore.getState().theme).toBe("dark");
      expect(document.documentElement.classList.contains("dark")).toBe(true);
      expect(localStorage.getItem("bbm-theme")).toBe("dark");
    });

    it("sets light theme and removes dark class", () => {
      document.documentElement.classList.add("dark");

      useThemeStore.getState().setTheme("light");

      expect(useThemeStore.getState().theme).toBe("light");
      expect(document.documentElement.classList.contains("dark")).toBe(false);
      expect(localStorage.getItem("bbm-theme")).toBe("light");
    });

    it("keeps the browser chrome in sync with the theme", () => {
      const meta = document.createElement("meta");
      meta.name = "theme-color";
      meta.content = "#f97316";
      document.head.appendChild(meta);

      useThemeStore.getState().setTheme("dark");
      expect(document.documentElement.style.colorScheme).toBe("dark");
      expect(meta.content).toBe("#0c0a09");

      useThemeStore.getState().setTheme("light");
      expect(document.documentElement.style.colorScheme).toBe("light");
      expect(meta.content).toBe("#f97316");
    });

    it("swallows localStorage write failures silently", () => {
      // Mock localStorage.setItem to throw
      vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
        throw new DOMException("QuotaExceededError");
      });

      // Should not throw
      expect(() => useThemeStore.getState().setTheme("dark")).not.toThrow();
      expect(useThemeStore.getState().theme).toBe("dark");
      expect(document.documentElement.classList.contains("dark")).toBe(true);

      vi.mocked(Storage.prototype.setItem).mockRestore();
    });
  });

  describe("toggleTheme", () => {
    it("toggles from light to dark", () => {
      useThemeStore.setState({ theme: "light" });

      useThemeStore.getState().toggleTheme();

      expect(useThemeStore.getState().theme).toBe("dark");
      expect(document.documentElement.classList.contains("dark")).toBe(true);
    });

    it("toggles from dark to light", () => {
      useThemeStore.setState({ theme: "dark" });
      document.documentElement.classList.add("dark");

      useThemeStore.getState().toggleTheme();

      expect(useThemeStore.getState().theme).toBe("light");
      expect(document.documentElement.classList.contains("dark")).toBe(false);
    });

    it("persists toggled theme to localStorage", () => {
      useThemeStore.setState({ theme: "light", mode: "light" });

      useThemeStore.getState().toggleTheme();

      expect(localStorage.getItem("bbm-theme")).toBe("dark");
    });
  });
});
