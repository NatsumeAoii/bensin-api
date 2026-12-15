import { create } from "zustand";
import { persist } from "zustand/middleware";
import { isValidSlug } from "@/utils/slug";
import {
  attachCrossTabSync,
  createVersionedStorage,
} from "@/app/stores/persisted";

export const MAX_BOOKMARKS = 20;
export const BOOKMARKS_STORAGE_KEY = "bbm-bookmarks";

export type ToggleBookmarkResult = "added" | "removed" | "cap" | "invalid";

interface RemovedBookmark {
  slug: string;
  index: number;
}

interface BookmarkState {
  bookmarks: string[];
  /** Last removed bookmark, kept (ephemerally) so removal can be undone. */
  lastRemoved: RemovedBookmark | null;
  /** Snapshot taken by clearAll, kept so clear-all can be undone. */
  lastCleared: string[] | null;
  /** True when the last localStorage write failed (quota/private mode). */
  persistError: boolean;
  toggleBookmark: (slug: string) => ToggleBookmarkResult;
  isBookmarked: (slug: string) => boolean;
  clearAll: () => void;
  restoreCleared: () => void;
  undoRemove: () => void;
  mergeBookmarks: (slugs: string[]) => void;
}

type PersistedBookmarks = Pick<BookmarkState, "bookmarks">;

/**
 * Validates untrusted bookmark input: only real slugs survive, duplicates
 * keep their first position, and the list is capped at MAX_BOOKMARKS. Used
 * at load (rehydration/migration) and on every write path.
 */
export function sanitizeBookmarks(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const entry of input) {
    if (typeof entry !== "string") continue;
    const slug = entry.trim();
    if (!isValidSlug(slug) || seen.has(slug)) continue;
    seen.add(slug);
    result.push(slug);
    if (result.length >= MAX_BOOKMARKS) break;
  }
  return result;
}

function migrateBookmarks(
  persisted: unknown,
  version: number
): PersistedBookmarks {
  void version;
  const candidate = (persisted as PersistedBookmarks | undefined)?.bookmarks;
  // v0 stored a bare string array; getItem already wraps it as state.
  return { bookmarks: sanitizeBookmarks(candidate ?? persisted) };
}

let reportWriteError = () => {};
let reportWriteSuccess = () => {};

const storage = createVersionedStorage<PersistedBookmarks>({
  name: BOOKMARKS_STORAGE_KEY,
  parseLegacy: (raw) => {
    try {
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed)
        ? { bookmarks: sanitizeBookmarks(parsed) }
        : null;
    } catch {
      return null;
    }
  },
  onWriteError: () => reportWriteError(),
  onWriteSuccess: () => reportWriteSuccess(),
});

export const useBookmarkStore = create<BookmarkState>()(
  persist(
    (set, get) => ({
      bookmarks: [],
      lastRemoved: null,
      lastCleared: null,
      persistError: false,

      toggleBookmark: (slug) => {
        if (!isValidSlug(slug)) return "invalid";
        const { bookmarks } = get();
        const idx = bookmarks.indexOf(slug);
        if (idx >= 0) {
          set({
            bookmarks: bookmarks.filter((s) => s !== slug),
            lastRemoved: { slug, index: idx },
          });
          return "removed";
        }
        if (bookmarks.length >= MAX_BOOKMARKS) return "cap";
        set({ bookmarks: [...bookmarks, slug], lastRemoved: null });
        return "added";
      },

      isBookmarked: (slug) => get().bookmarks.includes(slug),

      clearAll: () => {
        const { bookmarks } = get();
        if (bookmarks.length === 0) return;
        set({ bookmarks: [], lastCleared: [...bookmarks], lastRemoved: null });
      },

      restoreCleared: () => {
        const { lastCleared } = get();
        if (!lastCleared || lastCleared.length === 0) return;
        set({ bookmarks: sanitizeBookmarks(lastCleared), lastCleared: null });
      },

      undoRemove: () => {
        const { bookmarks, lastRemoved } = get();
        if (!lastRemoved || bookmarks.includes(lastRemoved.slug)) return;
        if (bookmarks.length >= MAX_BOOKMARKS) {
          set({ lastRemoved: null });
          return;
        }
        const next = [...bookmarks];
        const index = Math.min(lastRemoved.index, next.length);
        next.splice(index, 0, lastRemoved.slug);
        set({ bookmarks: sanitizeBookmarks(next), lastRemoved: null });
      },

      mergeBookmarks: (slugs) => {
        const next = sanitizeBookmarks([...get().bookmarks, ...slugs]);
        set({ bookmarks: next });
      },
    }),
    {
      name: BOOKMARKS_STORAGE_KEY,
      version: 1,
      storage,
      migrate: migrateBookmarks,
      partialize: (state) => ({ bookmarks: state.bookmarks }),
    }
  )
);

reportWriteError = () => {
  if (!useBookmarkStore.getState().persistError) {
    useBookmarkStore.setState({ persistError: true });
  }
};
reportWriteSuccess = () => {
  if (useBookmarkStore.getState().persistError) {
    useBookmarkStore.setState({ persistError: false });
  }
};

// Another tab's bookmark changes appear here without a reload (ST-01).
attachCrossTabSync(useBookmarkStore, BOOKMARKS_STORAGE_KEY);
