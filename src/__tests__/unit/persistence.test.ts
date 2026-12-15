import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetAllStores } from "@/__tests__/test-utils";
import { useBookmarkStore } from "@/features/personal/bookmarks/bookmark-store";
import { useLocaleStore, parseStoredLocale } from "@/app/stores/locale-store";
import { useThemeStore } from "@/app/stores/theme-store";
import { useWatchlistStore } from "@/features/personal/watchlist/watchlist-store";

/**
 * TST-06 persistence matrix: for every persisted store, the five hostile
 * storage cases must degrade to sane defaults without throwing:
 * missing key, corrupt JSON, future version, quota failure, migrate-once.
 *
 * Bookmark cap-at-read and cross-tab sync are already covered in
 * bookmark-store.test.ts (ST-01); this file owns the uniform matrix,
 * including the future-version case none of the per-store suites had.
 * Theme persists a bare mode string (no envelope), so its
 * future-version/migrate cases assert the equivalent contract: unknown
 * values are ignored and a stored value round-trips byte-identically.
 */

function throwOnSetItem() {
  return vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("QuotaExceededError", "QuotaExceededError");
  });
}

beforeEach(() => {
  resetAllStores({ clearStorage: true });
  useBookmarkStore.setState({
    bookmarks: [],
    lastRemoved: null,
    lastCleared: null,
    persistError: false,
  });
  useLocaleStore.setState({
    locale: "id",
    explicit: false,
    persistError: false,
  });
  useThemeStore.setState({ theme: "light", mode: "system" });
  useWatchlistStore.setState({
    watches: [],
    lastRemoved: null,
    persistError: false,
  });
  window.history.pushState({}, "", "/");
});

afterEach(() => {
  vi.restoreAllMocks();
  window.history.pushState({}, "", "/");
});

describe("bookmark-store persistence (bbm-bookmarks, v1 envelope)", () => {
  const KEY = "bbm-bookmarks";

  it("missing key rehydrates to empty bookmarks", async () => {
    await useBookmarkStore.persist.rehydrate();
    expect(useBookmarkStore.getState().bookmarks).toEqual([]);
  });

  it("corrupt JSON rehydrates to empty bookmarks and the store keeps working", async () => {
    localStorage.setItem(KEY, "not-json{");
    await useBookmarkStore.persist.rehydrate();
    expect(useBookmarkStore.getState().bookmarks).toEqual([]);
    useBookmarkStore.getState().toggleBookmark("aceh");
    expect(useBookmarkStore.getState().bookmarks).toContain("aceh");
  });

  it("future version envelope is sanitized through migrate, never trusted raw", async () => {
    localStorage.setItem(
      KEY,
      JSON.stringify({
        state: { bookmarks: ["aceh", "aceh", "Bad Slug", 42] },
        version: 99,
      })
    );
    await useBookmarkStore.persist.rehydrate();
    expect(useBookmarkStore.getState().bookmarks).toEqual(["aceh"]);
  });

  it("migrates a legacy bare array exactly once, then storage is byte-stable", async () => {
    localStorage.setItem(KEY, JSON.stringify(["aceh", "bali"]));
    await useBookmarkStore.persist.rehydrate();
    expect(useBookmarkStore.getState().bookmarks).toEqual(["aceh", "bali"]);

    const afterFirst = localStorage.getItem(KEY);
    const parsed = JSON.parse(afterFirst!);
    expect(parsed.version).toBe(1);

    await useBookmarkStore.persist.rehydrate();
    expect(localStorage.getItem(KEY)).toBe(afterFirst);
    expect(useBookmarkStore.getState().bookmarks).toEqual(["aceh", "bali"]);
  });
});

describe("locale-store persistence (bbm-locale, v1 envelope)", () => {
  const KEY = "bbm-locale";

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

  it("missing key falls back to navigator detection without pinning", () => {
    setLanguages(["en-US"]);
    useLocaleStore.getState().initLocale();
    expect(useLocaleStore.getState().locale).toBe("en");
    expect(useLocaleStore.getState().explicit).toBe(false);
  });

  it("corrupt JSON falls back to detection instead of throwing", () => {
    setLanguages(["id-ID"]);
    localStorage.setItem(KEY, "{corrupt");
    expect(() => useLocaleStore.getState().initLocale()).not.toThrow();
    expect(useLocaleStore.getState().locale).toBe("id");
    expect(parseStoredLocale("{corrupt")).toEqual({
      locale: null,
      explicit: false,
    });
  });

  it("future version envelope still parses to a sanitized explicit choice", () => {
    setLanguages(["id-ID"]);
    const raw = JSON.stringify({
      state: { locale: "en", explicit: true },
      version: 99,
    });
    expect(parseStoredLocale(raw)).toEqual({ locale: "en", explicit: true });
    localStorage.setItem(KEY, raw);
    useLocaleStore.getState().initLocale();
    expect(useLocaleStore.getState().locale).toBe("en");
  });

  it("quota failure on setLocale updates memory, flags persistError, never throws", () => {
    const spy = throwOnSetItem();
    try {
      expect(() => useLocaleStore.getState().setLocale("en")).not.toThrow();
      expect(useLocaleStore.getState().locale).toBe("en");
      expect(useLocaleStore.getState().persistError).toBe(true);
    } finally {
      spy.mockRestore();
    }
  });

  it("migrates a legacy bare value exactly once, then storage is byte-stable", () => {
    localStorage.setItem(KEY, "en");
    useLocaleStore.getState().initLocale();
    expect(useLocaleStore.getState().locale).toBe("en");
    expect(useLocaleStore.getState().explicit).toBe(true);

    const afterFirst = localStorage.getItem(KEY);
    expect(JSON.parse(afterFirst!).version).toBe(1);

    useLocaleStore.getState().initLocale();
    expect(localStorage.getItem(KEY)).toBe(afterFirst);
  });
});

describe("watchlist-store persistence (bbm-watchlist-v1, v1 envelope)", () => {
  const KEY = "bbm-watchlist-v1";
  const validEntry = {
    id: "aceh:Pertamax",
    provinceSlug: "aceh",
    provinceName: "Aceh",
    product: "Pertamax",
    lastReadDate: "2026-01-01",
    createdAt: "2026-01-01T00:00:00.000Z",
  };

  it("missing key rehydrates to no watches", async () => {
    await useWatchlistStore.persist.rehydrate();
    expect(useWatchlistStore.getState().watches).toEqual([]);
  });

  it("corrupt JSON rehydrates to no watches", async () => {
    localStorage.setItem(KEY, "][broken");
    await useWatchlistStore.persist.rehydrate();
    expect(useWatchlistStore.getState().watches).toEqual([]);
  });

  it("future version envelope entries are sanitized through migrate", async () => {
    localStorage.setItem(
      KEY,
      JSON.stringify({
        state: {
          watches: [
            validEntry,
            { id: "x", provinceSlug: "Bad Slug", product: "Pertamax" },
            validEntry,
          ],
        },
        version: 99,
      })
    );
    await useWatchlistStore.persist.rehydrate();
    const watches = useWatchlistStore.getState().watches;
    expect(watches).toHaveLength(1);
    expect(watches[0].id).toBe("aceh:Pertamax");
  });

  it("quota failure on addWatch keeps the entry in memory and flags persistError", () => {
    const spy = throwOnSetItem();
    try {
      const added = useWatchlistStore.getState().addWatch({
        provinceSlug: "aceh",
        provinceName: "Aceh",
        product: "Pertamax",
        baselineDate: "2026-01-01",
      });
      expect(added).not.toBeNull();
      expect(useWatchlistStore.getState().watches).toHaveLength(1);
      expect(useWatchlistStore.getState().persistError).toBe(true);
    } finally {
      spy.mockRestore();
    }
  });

  it("rehydrating a current envelope is byte-stable (migrate runs once)", async () => {
    const envelope = JSON.stringify({
      state: { watches: [validEntry] },
      version: 1,
    });
    localStorage.setItem(KEY, envelope);
    await useWatchlistStore.persist.rehydrate();
    expect(useWatchlistStore.getState().watches).toHaveLength(1);
    const afterFirst = localStorage.getItem(KEY);
    await useWatchlistStore.persist.rehydrate();
    expect(localStorage.getItem(KEY)).toBe(afterFirst);
  });
});

describe("theme-store persistence (bare mode string)", () => {
  const KEY = "theme";

  it("missing key resolves to system mode and writes nothing", () => {
    useThemeStore.getState().initTheme();
    expect(useThemeStore.getState().mode).toBe("system");
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it("corrupt/unknown stored value is ignored, resolving to system", () => {
    localStorage.setItem(KEY, "{corrupt-json");
    expect(() => useThemeStore.getState().initTheme()).not.toThrow();
    expect(useThemeStore.getState().mode).toBe("system");
  });

  it("unknown future mode value is ignored rather than applied", () => {
    localStorage.setItem(KEY, "midnight");
    useThemeStore.getState().initTheme();
    expect(useThemeStore.getState().mode).toBe("system");
    expect(useThemeStore.getState().theme).toBe("light");
  });

  it("quota failure on toggle updates the document and never throws", () => {
    const spy = throwOnSetItem();
    try {
      expect(() => useThemeStore.getState().toggleTheme()).not.toThrow();
      expect(useThemeStore.getState().theme).toBe("dark");
      expect(document.documentElement.classList.contains("dark")).toBe(true);
    } finally {
      spy.mockRestore();
    }
  });

  it("stored explicit mode round-trips byte-identically across boots", () => {
    localStorage.setItem(KEY, "dark");
    useThemeStore.getState().initTheme();
    expect(useThemeStore.getState().mode).toBe("dark");
    const afterFirst = localStorage.getItem(KEY);
    useThemeStore.getState().initTheme();
    expect(localStorage.getItem(KEY)).toBe(afterFirst);
  });
});
