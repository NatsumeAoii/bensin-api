import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { LocationFamily } from "@/types/locations/location";
import { LOCATION_FAMILIES } from "@/types/locations/location";
import {
  attachCrossTabSync,
  createVersionedStorage,
} from "@/app/stores/persisted";

export const MAX_SHORTLIST = 100;
export const SHORTLIST_STORAGE_KEY = "bbm-shortlist-v1";

export interface ShortlistEntry {
  /** `${pagePath}#${shareKey}` so the same outlet on two pages stays distinct. */
  id: string;
  shareKey: string;
  family: LocationFamily;
  title: string;
  kind: string;
  address: string | null;
  city: string | null;
  province: string | null;
  /** Router path of the list page that produced this record. */
  pagePath: string;
  note: string;
  addedAt: string;
}

export type ShortlistInput = Omit<ShortlistEntry, "id" | "note" | "addedAt"> & {
  note?: string;
};

const MAX_TITLE = 160;
const MAX_TEXT = 300;
const MAX_NOTE = 500;

function cleanText(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const cleaned = value.replace(/\s+/g, " ").trim().slice(0, max);
  return cleaned.length > 0 ? cleaned : null;
}

function cleanNullableText(value: unknown, max: number): string | null {
  const cleaned = cleanText(value, max);
  return cleaned === null || cleaned === "-" ? null : cleaned;
}

export function shortlistEntryId(pagePath: string, shareKey: string): string {
  return `${pagePath}#${shareKey}`;
}

function sanitizeEntry(input: unknown): ShortlistEntry | null {
  if (input === null || typeof input !== "object") return null;
  const candidate = input as Partial<ShortlistEntry>;
  const title = cleanText(candidate.title, MAX_TITLE);
  const shareKey = cleanText(candidate.shareKey, MAX_TEXT);
  const pagePath = cleanText(candidate.pagePath, MAX_TEXT);
  if (!title || !shareKey || !pagePath) return null;
  if (
    candidate.family === undefined ||
    !(LOCATION_FAMILIES as readonly string[]).includes(candidate.family)
  ) {
    return null;
  }
  return {
    id: shortlistEntryId(pagePath, shareKey),
    shareKey,
    family: candidate.family,
    title,
    kind: cleanText(candidate.kind, 80) ?? candidate.family,
    address: cleanNullableText(candidate.address, MAX_TEXT),
    city: cleanNullableText(candidate.city, 120),
    province: cleanNullableText(candidate.province, 120),
    pagePath,
    note: cleanText(candidate.note, MAX_NOTE) ?? "",
    addedAt:
      typeof candidate.addedAt === "string"
        ? candidate.addedAt
        : new Date().toISOString(),
  };
}

/** Validates untrusted shortlist entries (load/migration boundary, ST-07). */
export function sanitizeShortlist(input: unknown): ShortlistEntry[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const result: ShortlistEntry[] = [];
  for (const raw of input) {
    const entry = sanitizeEntry(raw);
    if (!entry || seen.has(entry.id)) continue;
    seen.add(entry.id);
    result.push(entry);
    if (result.length >= MAX_SHORTLIST) break;
  }
  return result;
}

type PersistedShortlist = Pick<ShortlistState, "entries">;

interface ShortlistState {
  entries: ShortlistEntry[];
  lastRemoved: { entry: ShortlistEntry; index: number } | null;
  persistError: boolean;
  addEntry: (input: ShortlistInput) => ShortlistEntry | null;
  removeEntry: (id: string) => void;
  undoRemove: () => void;
  moveEntry: (id: string, direction: -1 | 1) => void;
  setNote: (id: string, note: string) => void;
  clear: () => void;
}

function migrateShortlist(persisted: unknown): PersistedShortlist {
  return {
    entries: sanitizeShortlist(
      (persisted as PersistedShortlist | undefined)?.entries
    ),
  };
}

let reportWriteError = () => {};
let reportWriteSuccess = () => {};

const storage = createVersionedStorage<PersistedShortlist>({
  name: SHORTLIST_STORAGE_KEY,
  parseLegacy: () => null,
  onWriteError: () => reportWriteError(),
  onWriteSuccess: () => reportWriteSuccess(),
});

export const useShortlistStore = create<ShortlistState>()(
  persist(
    (set, get) => ({
      entries: [],
      lastRemoved: null,
      persistError: false,

      addEntry: (input) => {
        const entry = sanitizeEntry({
          ...input,
          addedAt: new Date().toISOString(),
        });
        if (!entry) return null;
        const existing = get().entries.find((e) => e.id === entry.id);
        if (existing) return existing;
        if (get().entries.length >= MAX_SHORTLIST) return null;
        set({ entries: [...get().entries, entry], lastRemoved: null });
        return entry;
      },

      removeEntry: (id) => {
        const entries = get().entries;
        const index = entries.findIndex((e) => e.id === id);
        if (index < 0) return;
        set({
          entries: entries.filter((e) => e.id !== id),
          lastRemoved: { entry: entries[index], index },
        });
      },

      undoRemove: () => {
        const { entries, lastRemoved } = get();
        if (!lastRemoved) return;
        if (
          entries.some((e) => e.id === lastRemoved.entry.id) ||
          entries.length >= MAX_SHORTLIST
        ) {
          set({ lastRemoved: null });
          return;
        }
        const next = [...entries];
        next.splice(
          Math.min(lastRemoved.index, next.length),
          0,
          lastRemoved.entry
        );
        set({ entries: sanitizeShortlist(next), lastRemoved: null });
      },

      moveEntry: (id, direction) => {
        const entries = [...get().entries];
        const index = entries.findIndex((e) => e.id === id);
        const target = index + direction;
        if (index < 0 || target < 0 || target >= entries.length) return;
        const [entry] = entries.splice(index, 1);
        entries.splice(target, 0, entry);
        set({ entries });
      },

      setNote: (id, note) => {
        const cleaned = note.replace(/\s+/g, " ").trim().slice(0, MAX_NOTE);
        set({
          entries: get().entries.map((e) =>
            e.id === id ? { ...e, note: cleaned } : e
          ),
        });
      },

      clear: () => set({ entries: [], lastRemoved: null }),
    }),
    {
      name: SHORTLIST_STORAGE_KEY,
      version: 1,
      storage,
      migrate: migrateShortlist,
      partialize: (state) => ({ entries: state.entries }),
    }
  )
);

reportWriteError = () => {
  if (!useShortlistStore.getState().persistError) {
    useShortlistStore.setState({ persistError: true });
  }
};
reportWriteSuccess = () => {
  if (useShortlistStore.getState().persistError) {
    useShortlistStore.setState({ persistError: false });
  }
};

attachCrossTabSync(useShortlistStore, SHORTLIST_STORAGE_KEY);
