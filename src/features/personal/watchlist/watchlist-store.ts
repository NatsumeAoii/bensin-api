import { create } from "zustand";
import { persist } from "zustand/middleware";
import { isValidSlug } from "@/utils/slug";
import {
  attachCrossTabSync,
  createVersionedStorage,
} from "@/app/stores/persisted";

export const MAX_WATCHES = 50;
export const WATCHLIST_STORAGE_KEY = "bbm-watchlist-v1";

export interface WatchEntry {
  /** Stable id: `${provinceSlug}:${product}`. */
  id: string;
  provinceSlug: string;
  provinceName: string;
  product: string;
  /** Feed date the watch was baselined at; events after it are unread. */
  lastReadDate: string;
  createdAt: string;
}

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function watchId(provinceSlug: string, product: string): string {
  return `${provinceSlug}:${product}`;
}

export function isValidWatchDate(value: unknown): value is string {
  return typeof value === "string" && DATE_PATTERN.test(value);
}

function sanitizeProduct(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const product = value.trim().slice(0, 80);
  return product.length > 0 ? product : null;
}

function sanitizeName(value: unknown): string {
  return typeof value === "string" ? value.trim().slice(0, 120) : "";
}

/** Validates untrusted watch entries (load/migration boundary, ST-06). */
export function sanitizeWatches(input: unknown): WatchEntry[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const result: WatchEntry[] = [];
  for (const entry of input) {
    if (entry === null || typeof entry !== "object") continue;
    const candidate = entry as Partial<WatchEntry>;
    if (!isValidSlug(candidate.provinceSlug)) continue;
    const product = sanitizeProduct(candidate.product);
    if (!product) continue;
    const id = watchId(candidate.provinceSlug, product);
    if (seen.has(id)) continue;
    seen.add(id);
    result.push({
      id,
      provinceSlug: candidate.provinceSlug,
      provinceName: sanitizeName(candidate.provinceName),
      product,
      lastReadDate: isValidWatchDate(candidate.lastReadDate)
        ? candidate.lastReadDate
        : "1970-01-01",
      createdAt:
        typeof candidate.createdAt === "string"
          ? candidate.createdAt
          : new Date().toISOString(),
    });
    if (result.length >= MAX_WATCHES) break;
  }
  return result;
}

type PersistedWatches = Pick<WatchState, "watches">;

interface WatchState {
  watches: WatchEntry[];
  lastRemoved: { entry: WatchEntry; index: number } | null;
  persistError: boolean;
  addWatch: (entry: {
    provinceSlug: string;
    provinceName: string;
    product: string;
    baselineDate?: string;
  }) => WatchEntry | null;
  removeWatch: (id: string) => void;
  undoRemove: () => void;
  markRead: (id: string, throughDate: string) => void;
  clear: () => void;
}

function migrateWatches(persisted: unknown): PersistedWatches {
  return {
    watches: sanitizeWatches(
      (persisted as PersistedWatches | undefined)?.watches
    ),
  };
}

let reportWriteError = () => {};
let reportWriteSuccess = () => {};

const storage = createVersionedStorage<PersistedWatches>({
  name: WATCHLIST_STORAGE_KEY,
  parseLegacy: () => null,
  onWriteError: () => reportWriteError(),
  onWriteSuccess: () => reportWriteSuccess(),
});

export const useWatchlistStore = create<WatchState>()(
  persist(
    (set, get) => ({
      watches: [],
      lastRemoved: null,
      persistError: false,

      addWatch: ({ provinceSlug, provinceName, product, baselineDate }) => {
        if (!isValidSlug(provinceSlug)) return null;
        const cleanProduct = sanitizeProduct(product);
        if (!cleanProduct) return null;
        const id = watchId(provinceSlug, cleanProduct);
        const existing = get().watches.find((w) => w.id === id);
        if (existing) return existing;
        if (get().watches.length >= MAX_WATCHES) return null;
        const entry: WatchEntry = {
          id,
          provinceSlug,
          provinceName: sanitizeName(provinceName),
          product: cleanProduct,
          lastReadDate: isValidWatchDate(baselineDate)
            ? baselineDate
            : new Date().toISOString().slice(0, 10),
          createdAt: new Date().toISOString(),
        };
        set({ watches: [...get().watches, entry], lastRemoved: null });
        return entry;
      },

      removeWatch: (id) => {
        const watches = get().watches;
        const index = watches.findIndex((w) => w.id === id);
        if (index < 0) return;
        set({
          watches: watches.filter((w) => w.id !== id),
          lastRemoved: { entry: watches[index], index },
        });
      },

      undoRemove: () => {
        const { watches, lastRemoved } = get();
        if (!lastRemoved) return;
        if (watches.some((w) => w.id === lastRemoved.entry.id)) {
          set({ lastRemoved: null });
          return;
        }
        if (watches.length >= MAX_WATCHES) {
          set({ lastRemoved: null });
          return;
        }
        const next = [...watches];
        next.splice(
          Math.min(lastRemoved.index, next.length),
          0,
          lastRemoved.entry
        );
        set({ watches: sanitizeWatches(next), lastRemoved: null });
      },

      markRead: (id, throughDate) => {
        if (!isValidWatchDate(throughDate)) return;
        set({
          watches: get().watches.map((w) =>
            w.id === id && throughDate > w.lastReadDate
              ? { ...w, lastReadDate: throughDate }
              : w
          ),
        });
      },

      clear: () => set({ watches: [], lastRemoved: null }),
    }),
    {
      name: WATCHLIST_STORAGE_KEY,
      version: 1,
      storage,
      migrate: migrateWatches,
      partialize: (state) => ({ watches: state.watches }),
    }
  )
);

reportWriteError = () => {
  if (!useWatchlistStore.getState().persistError) {
    useWatchlistStore.setState({ persistError: true });
  }
};
reportWriteSuccess = () => {
  if (useWatchlistStore.getState().persistError) {
    useWatchlistStore.setState({ persistError: false });
  }
};

attachCrossTabSync(useWatchlistStore, WATCHLIST_STORAGE_KEY);
