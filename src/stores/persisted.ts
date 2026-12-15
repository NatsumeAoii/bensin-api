import type { PersistStorage, StorageValue } from "zustand/middleware";

/**
 * Shared versioned-storage adapter for persisted stores (ST-09).
 *
 * Legacy keys stored bare values before the v1 envelope existed:
 * - bookmarks: a bare JSON array under `bbm-bookmarks`
 * - theme/locale: a bare string such as `"dark"` / `"en"`
 *
 * `createVersionedStorage` reads those legacy shapes as version 0 so the
 * store `migrate` function can upgrade them exactly once, and writes the
 * zustand envelope `{ state, version }` from then on. Writes that fail
 * (quota, private mode) are reported through `onWriteError` instead of
 * being swallowed, so stores can surface a persist failure to the UI.
 * Identical rewrites are skipped, which keeps cross-tab rehydration from
 * bouncing storage events between tabs forever.
 */
export interface VersionedStorageOptions<S> {
  /** Key under `localStorage`. Kept stable across the migration. */
  name: string;
  /**
   * Converts a legacy raw string into a version-0 persisted state, or
   * returns null when the raw value is unusable (corrupt state then falls
   * back to the store defaults through `migrate`).
   */
  parseLegacy: (raw: string) => S | null;
  onWriteError?: () => void;
  onWriteSuccess?: () => void;
}

function isStorageValue<S>(value: unknown): value is StorageValue<S> {
  if (value === null || typeof value !== "object") return false;
  const candidate = value as { state?: unknown; version?: unknown };
  return "state" in candidate && typeof candidate.version === "number";
}

export function createVersionedStorage<S>(
  options: VersionedStorageOptions<S>
): PersistStorage<S> {
  const { parseLegacy, onWriteError, onWriteSuccess } = options;

  return {
    getItem: (key) => {
      const raw = ((): string | null => {
        try {
          return localStorage.getItem(key);
        } catch {
          return null;
        }
      })();
      if (!raw) return null;

      try {
        const parsed: unknown = JSON.parse(raw);
        if (isStorageValue<S>(parsed)) return parsed;
        // Bare legacy JSON (for example the old bookmarks array).
        const legacy = parseLegacy(raw);
        return legacy === null ? null : { state: legacy, version: 0 };
      } catch {
        // Not JSON at all: either a bare legacy string or corruption.
        const legacy = parseLegacy(raw);
        return legacy === null ? null : { state: legacy, version: 0 };
      }
    },

    setItem: (key, value) => {
      try {
        const serialized = JSON.stringify(value);
        if (localStorage.getItem(key) === serialized) return;
        localStorage.setItem(key, serialized);
        onWriteSuccess?.();
      } catch {
        onWriteError?.();
      }
    },

    removeItem: (key) => {
      try {
        localStorage.removeItem(key);
      } catch {
        // Removal failure leaves the previous value; nothing else to do.
      }
    },
  };
}

interface RehydratableStore {
  persist: { rehydrate: () => Promise<void> | void };
}

/**
 * Re-reads a persisted store when another tab writes its storage key.
 * The identical-write guard in `createVersionedStorage` prevents loops.
 */
export function attachCrossTabSync(
  store: RehydratableStore,
  name: string
): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = (event: StorageEvent) => {
    if (event.key !== name) return;
    void store.persist.rehydrate();
  };
  window.addEventListener("storage", handler);
  return () => window.removeEventListener("storage", handler);
}
