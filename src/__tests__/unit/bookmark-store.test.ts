import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  MAX_BOOKMARKS,
  sanitizeBookmarks,
  useBookmarkStore,
} from "@/features/personal/bookmarks/bookmark-store";

function readPersistedBookmarks(): string[] {
  const raw = localStorage.getItem("bbm-bookmarks");
  if (!raw) return [];
  const parsed = JSON.parse(raw) as {
    state?: { bookmarks?: string[] };
    version?: number;
  };
  return parsed.state?.bookmarks ?? [];
}

function resetStore() {
  useBookmarkStore.setState({
    bookmarks: [],
    lastRemoved: null,
    lastCleared: null,
    persistError: false,
  });
}

describe("Bookmark Store", () => {
  beforeEach(() => {
    resetStore();
    localStorage.clear();
  });

  describe("toggleBookmark", () => {
    it("adds a bookmark when not bookmarked", () => {
      expect(useBookmarkStore.getState().toggleBookmark("aceh")).toBe("added");
      expect(useBookmarkStore.getState().bookmarks).toContain("aceh");
    });

    it("removes a bookmark when already bookmarked", () => {
      useBookmarkStore.setState({ bookmarks: ["aceh"] });
      expect(useBookmarkStore.getState().toggleBookmark("aceh")).toBe(
        "removed"
      );
      expect(useBookmarkStore.getState().bookmarks).not.toContain("aceh");
    });

    it("rejects invalid slugs", () => {
      expect(useBookmarkStore.getState().toggleBookmark("Not A Slug")).toBe(
        "invalid"
      );
      expect(useBookmarkStore.getState().toggleBookmark("../admin")).toBe(
        "invalid"
      );
      expect(useBookmarkStore.getState().bookmarks).toEqual([]);
    });

    it("persists to localStorage as a v1 envelope", () => {
      useBookmarkStore.getState().toggleBookmark("bali");
      expect(readPersistedBookmarks()).toEqual(["bali"]);
      const parsed = JSON.parse(localStorage.getItem("bbm-bookmarks")!);
      expect(parsed.version).toBe(1);
    });

    it("reports the cap instead of silently doing nothing", () => {
      const slugs = Array.from({ length: 20 }, (_, i) => `slug-${i}`);
      useBookmarkStore.setState({ bookmarks: slugs });

      expect(useBookmarkStore.getState().toggleBookmark("new-slug")).toBe(
        "cap"
      );
      expect(useBookmarkStore.getState().bookmarks).toHaveLength(20);
    });

    it("still allows removing from a full list", () => {
      const slugs = Array.from({ length: 20 }, (_, i) => `slug-${i}`);
      useBookmarkStore.setState({ bookmarks: slugs });

      useBookmarkStore.getState().toggleBookmark("slug-5");
      expect(useBookmarkStore.getState().bookmarks).not.toContain("slug-5");
      expect(useBookmarkStore.getState().bookmarks).toHaveLength(19);
    });
  });

  describe("isBookmarked", () => {
    it("returns true for bookmarked slug", () => {
      useBookmarkStore.setState({ bookmarks: ["aceh"] });
      expect(useBookmarkStore.getState().isBookmarked("aceh")).toBe(true);
    });

    it("returns false for non-bookmarked slug", () => {
      expect(useBookmarkStore.getState().isBookmarked("aceh")).toBe(false);
    });
  });

  describe("clearAll and undo", () => {
    it("empties the bookmarks array", () => {
      useBookmarkStore.setState({ bookmarks: ["aceh", "bali"] });
      useBookmarkStore.getState().clearAll();
      expect(useBookmarkStore.getState().bookmarks).toEqual([]);
    });

    it("persists empty array to localStorage", () => {
      useBookmarkStore.setState({ bookmarks: ["aceh"] });
      useBookmarkStore.getState().clearAll();
      expect(readPersistedBookmarks()).toEqual([]);
    });

    it("restoreCleared brings back the cleared list", () => {
      useBookmarkStore.setState({ bookmarks: ["aceh", "bali"] });
      useBookmarkStore.getState().clearAll();
      useBookmarkStore.getState().restoreCleared();
      expect(useBookmarkStore.getState().bookmarks).toEqual(["aceh", "bali"]);
    });

    it("undoRemove restores the slug at its original index", () => {
      useBookmarkStore.setState({ bookmarks: ["aceh", "bali", "papua"] });
      useBookmarkStore.getState().toggleBookmark("bali");
      useBookmarkStore.getState().undoRemove();
      expect(useBookmarkStore.getState().bookmarks).toEqual([
        "aceh",
        "bali",
        "papua",
      ]);
    });
  });

  describe("load validation (ST-01)", () => {
    it("sanitizeBookmarks keeps <=20 valid unique slugs from hostile input", () => {
      const hostile: unknown[] = [];
      for (let i = 0; i < 10_000; i += 1) hostile.push(`slug-${i}`);
      hostile.push("aceh", "aceh", 42, null, {}, "Bad Slug", "", "  bali  ");
      const result = sanitizeBookmarks(hostile);
      expect(result.length).toBe(MAX_BOOKMARKS);
      expect(new Set(result).size).toBe(result.length);
      expect(sanitizeBookmarks("not-an-array")).toEqual([]);
      expect(sanitizeBookmarks(null)).toEqual([]);
    });

    it("migrates a legacy v0 bare array on rehydrate", async () => {
      localStorage.setItem(
        "bbm-bookmarks",
        JSON.stringify(["aceh", "aceh", "Bad Slug", "bali"])
      );
      await useBookmarkStore.persist.rehydrate();
      expect(useBookmarkStore.getState().bookmarks).toEqual(["aceh", "bali"]);
    });

    it("caps a legacy payload with thousands of entries at load", async () => {
      const many = Array.from({ length: 10_000 }, (_, i) => `slug-${i}`);
      localStorage.setItem("bbm-bookmarks", JSON.stringify(many));
      await useBookmarkStore.persist.rehydrate();
      expect(useBookmarkStore.getState().bookmarks).toHaveLength(MAX_BOOKMARKS);
    });

    it("falls back to empty bookmarks for corrupt JSON", async () => {
      localStorage.setItem("bbm-bookmarks", "not-json{");
      await useBookmarkStore.persist.rehydrate();
      expect(useBookmarkStore.getState().bookmarks).toEqual([]);
      // And the store keeps working afterwards.
      useBookmarkStore.getState().toggleBookmark("aceh");
      expect(useBookmarkStore.getState().bookmarks).toContain("aceh");
    });

    it("falls back to empty bookmarks for non-array JSON", async () => {
      localStorage.setItem("bbm-bookmarks", '{"not": "array"}');
      await useBookmarkStore.persist.rehydrate();
      expect(useBookmarkStore.getState().bookmarks).toEqual([]);
    });

    it("updates when another tab writes the bookmarks key", async () => {
      useBookmarkStore.setState({ bookmarks: ["aceh"] });
      localStorage.setItem(
        "bbm-bookmarks",
        JSON.stringify({ state: { bookmarks: ["bali"] }, version: 1 })
      );
      window.dispatchEvent(
        new StorageEvent("storage", { key: "bbm-bookmarks" })
      );
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(useBookmarkStore.getState().bookmarks).toEqual(["bali"]);
    });
  });

  describe("mergeBookmarks", () => {
    it("merges new slugs with existing", () => {
      useBookmarkStore.setState({ bookmarks: ["aceh"] });
      useBookmarkStore.getState().mergeBookmarks(["bali", "papua"]);
      expect(useBookmarkStore.getState().bookmarks).toEqual([
        "aceh",
        "bali",
        "papua",
      ]);
    });

    it("deduplicates slugs", () => {
      useBookmarkStore.setState({ bookmarks: ["aceh"] });
      useBookmarkStore.getState().mergeBookmarks(["aceh", "bali"]);
      expect(useBookmarkStore.getState().bookmarks).toEqual(["aceh", "bali"]);
    });

    it("respects max limit during merge", () => {
      const slugs = Array.from({ length: 18 }, (_, i) => `slug-${i}`);
      useBookmarkStore.setState({ bookmarks: slugs });
      useBookmarkStore
        .getState()
        .mergeBookmarks(["new-1", "new-2", "new-3", "new-4"]);
      expect(useBookmarkStore.getState().bookmarks).toHaveLength(20);
    });

    it("drops invalid slugs during merge", () => {
      useBookmarkStore.setState({ bookmarks: ["aceh"] });
      useBookmarkStore.getState().mergeBookmarks(["Nope", "", "bali"]);
      expect(useBookmarkStore.getState().bookmarks).toEqual(["aceh", "bali"]);
    });
  });

  describe("localStorage write failure", () => {
    it("does not throw and surfaces persistError", () => {
      vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
        throw new DOMException("QuotaExceededError");
      });

      expect(() =>
        useBookmarkStore.getState().toggleBookmark("aceh")
      ).not.toThrow();
      expect(useBookmarkStore.getState().bookmarks).toContain("aceh");
      expect(useBookmarkStore.getState().persistError).toBe(true);

      vi.mocked(Storage.prototype.setItem).mockRestore();
    });
  });
});
