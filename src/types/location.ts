/**
 * Types for the location directory served from /lokasi/.
 *
 * The location feed is separate from the v1 fuel snapshot. It has no
 * coordinates: every record carries text only, and Maps links are search
 * handoffs rather than verified pins.
 */

export const LOCATION_FAMILIES = ["spbu", "lpg", "ev", "bright"] as const;

export type LocationFamily = (typeof LOCATION_FAMILIES)[number];

export type LocationPartition = "city" | "province";

export interface LocationFamilyMeta {
  id: LocationFamily;
  label: string;
  total: number;
  unit: string;
  partition: LocationPartition;
  provinces?: number;
  cities?: boolean;
}

export interface LocationCatalogSection {
  id: string;
  label: string;
  kind: string;
  total: number;
  unit: string;
}

export interface LocationCatalogResponse {
  version: string;
  sections: LocationCatalogSection[];
  families: LocationFamilyMeta[];
}

export interface LocationValidationCheck {
  name: string;
  expected: number;
  actual: number;
  excluded?: number;
  note?: string;
  ok: boolean;
}

export interface LocationSummaryResponse {
  prices: {
    provinces: number;
    products: number;
    source_status: string;
    pertamina_updated_at: string | null;
    synced_at: string;
    history_provinces: number;
    history_points: number;
  };
  totals: {
    spbu: number;
    lpg: number;
    ev: number;
    bright: number;
    outlets: number;
  };
  ev: {
    spklu: number;
    spbklu: number;
    provinces: number;
  };
  provinces: {
    spbu: number;
    lpg: number;
    ev: number;
  };
  cities: {
    bright: number;
  };
  validation: {
    source: string;
    checks: LocationValidationCheck[];
    all_ok: boolean;
  };
  excluded: Record<string, Record<string, number>>;
}

export interface SpbuCityIndexEntry {
  name: string;
  count: number;
}

export interface SpbuProvinceIndexEntry {
  name: string;
  province_slug: string;
  count: number;
  cities: Record<string, SpbuCityIndexEntry>;
}

export interface SpbuIndexResponse {
  family: "spbu";
  total: number;
  province_count: number;
  provinces: Record<string, SpbuProvinceIndexEntry>;
}

export interface LpgProvinceIndexEntry {
  name: string;
  province_slug: string;
  count: number;
  agent_count: number;
  outlet_count: number;
}

export interface LpgIndexResponse {
  family: "lpg";
  total: number;
  province_count: number;
  provinces: Record<string, LpgProvinceIndexEntry>;
}

export interface EvProvinceIndexEntry {
  name: string;
  province_slug: string;
  count: number;
  spklu_count: number;
  spbklu_count: number;
}

export interface EvIndexResponse {
  family: "ev";
  total: number;
  spklu_total: number;
  spbklu_total: number;
  province_count: number;
  provinces: Record<string, EvProvinceIndexEntry>;
}

export interface BrightCityIndexEntry {
  name: string;
  city_slug: string;
  count: number;
  stores: number;
  cafes: number;
}

export interface BrightIndexResponse {
  family: "bright";
  total: number;
  city_count: number;
  cities: Record<string, BrightCityIndexEntry>;
}

export type LocationIndexResponse =
  SpbuIndexResponse | LpgIndexResponse | EvIndexResponse | BrightIndexResponse;

export interface SpbuOutlet {
  id: string;
  address: string | null;
}

export interface SpbuCityResponse {
  family: "spbu";
  province: string;
  province_slug: string;
  city: string;
  city_slug: string;
  count: number;
  outlets: SpbuOutlet[];
}

export interface LpgLocation {
  id: string;
  name: string;
  type: string;
  city: string;
  address: string | null;
}

export interface LpgProvinceResponse {
  family: "lpg";
  province: string;
  province_slug: string;
  count: number;
  agent_count: number;
  outlet_count: number;
  locations: LpgLocation[];
}

export interface EvOutlet {
  id: string;
  city: string;
  address: string | null;
  spklu: boolean;
  spbklu: boolean;
  spklu_brand: string | null;
  spbklu_brand: string | null;
}

export interface EvProvinceResponse {
  family: "ev";
  province: string;
  province_slug: string;
  count: number;
  spklu_count: number;
  spbklu_count: number;
  outlets: EvOutlet[];
}

export interface BrightOutlet {
  id: number;
  kind: "store" | "cafe";
  name: string;
  city: string;
  address: string | null;
}

export interface BrightCityResponse {
  family: "bright";
  city: string;
  city_slug: string;
  count: number;
  stores: number;
  cafes: number;
  outlets: BrightOutlet[];
}

export type LocationPayload =
  | SpbuCityResponse
  | LpgProvinceResponse
  | EvProvinceResponse
  | BrightCityResponse;

export type LocationBadgeTone =
  "accent" | "accent2" | "good" | "warn" | "neutral";

export interface LocationBadge {
  label: string;
  tone: LocationBadgeTone;
}

/**
 * A normalized row used by every list, address cell, and detail sheet.
 * `shareKey` is the stable, URL-safe JSON key used to reopen the sheet.
 */
export interface LocationRecord {
  family: LocationFamily;
  shareKey: string;
  keyParts: string[];
  id: string;
  title: string;
  kind: string;
  address: string | null;
  city: string | null;
  province: string | null;
  badges: LocationBadge[];
  status: string;
  source: string;
  mapsParts: string[];
}

export interface LocationIndexItem {
  family: LocationFamily;
  slug: string;
  name: string;
  count: number;
  cityCount?: number;
  agentCount?: number;
  outletCount?: number;
  spkluCount?: number;
  spbkluCount?: number;
  stores?: number;
  cafes?: number;
}
