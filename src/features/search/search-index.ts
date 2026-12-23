import type { LocationFamily } from "@/types/locations/location";
import { LOCATION_FAMILIES } from "@/types/locations/location";
import { isLocationFamily } from "@/features/locations/location";

/**
 * One slim row of the generated global search index
 * (`public/lokasi/search-index.json`, built by `pipeline/locations.py`).
 * `path` is the list page that hosts the record; `shareKey` reopens its
 * sheet via `?record=` on that page.
 */
export interface LocationSearchEntry {
  family: LocationFamily;
  id: string;
  title: string;
  kind: string;
  city: string | null;
  province: string | null;
  address: string | null;
  phone?: string | null;
  path: string;
  shareKey: string;
}

export interface LocationSearchIndex {
  version: string;
  generatedAt: string | null;
  total: number;
  entries: LocationSearchEntry[];
}

interface RawSearchEntry {
  f: string;
  id: string;
  t: string;
  k: string;
  c: string | null;
  p: string | null;
  a: string | null;
  path: string;
  s: string;
}

interface RawSearchIndex {
  version: string;
  generated_at?: string | null;
  total: number;
  records: RawSearchEntry[];
}

function isLocationFamilyValue(value: string): value is LocationFamily {
  return (LOCATION_FAMILIES as readonly string[]).includes(value);
}

export function parseLocationSearchIndex(data: unknown): LocationSearchIndex {
  if (
    typeof data !== "object" ||
    data === null ||
    !Array.isArray((data as RawSearchIndex).records)
  ) {
    throw new Error("Search index payload has an unexpected shape");
  }
  const raw = data as RawSearchIndex;
  const entries: LocationSearchEntry[] = [];
  for (const row of raw.records) {
    if (!row || !isLocationFamilyValue(String(row.f))) continue;
    if (typeof row.t !== "string" || typeof row.path !== "string") continue;
    const family = row.f as LocationFamily;
    entries.push({
      family,
      id: String(row.id ?? ""),
      title: row.t,
      kind: String(row.k ?? ""),
      city: row.c ?? null,
      province: row.p ?? null,
      address: row.a ?? null,
      path: row.path,
      shareKey: String(row.s ?? ""),
    });
  }
  return {
    version: String(raw.version ?? ""),
    generatedAt: raw.generated_at ?? null,
    total: entries.length,
    entries,
  };
}

let cached: Promise<LocationSearchIndex> | null = null;

/** Loads (once) and caches the static search index. */
export function loadLocationSearchIndex(): Promise<LocationSearchIndex> {
  if (!cached) {
    const base = (import.meta.env.BASE_URL || "").replace(/\/+$/, "");
    cached = fetch(`${base}/lokasi/search-index.json`)
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json() as Promise<unknown>;
      })
      .then(parseLocationSearchIndex)
      .catch((error) => {
        cached = null;
        throw error;
      });
  }
  return cached;
}

export function isSearchFamilyFilter(
  value: string | null
): value is LocationFamily | "all" {
  return value === "all" || (value !== null && isLocationFamily(value));
}
