import {
  LOCATION_FAMILIES,
  type BrightCityResponse,
  type EvProvinceResponse,
  type LocationFamily,
  type LocationIndexItem,
  type LocationIndexResponse,
  type LocationRecord,
  type LpgProvinceResponse,
  type SpbuCityResponse,
} from "@/types/locations/location";
import { Flame, Fuel, Store, Zap, type LucideIcon } from "lucide-react";
import type { TranslationKey } from "@/i18n/translations";
import { matchesSearchQuery } from "@/features/search/search";

export type AddressFilter = "all" | "with" | "without";
export type LocationSort = "name" | "city" | "address";

/** Family icons (UT-10 single source, alongside LOCATION_FAMILY_INFO). */
export const LOCATION_FAMILY_ICONS: Record<LocationFamily, LucideIcon> = {
  spbu: Fuel,
  lpg: Flame,
  ev: Zap,
  bright: Store,
};

/**
 * Record-list filter/pagination state, shared by LocationRecordList and
 * LocationRecordsPage (URL-backed). Lives here, not in the component file,
 * so the component file only exports the component.
 */
export interface LocationListState {
  query: string;
  addressFilter: AddressFilter;
  sort: LocationSort;
  page: number;
  pageSize: number;
}

export const DEFAULT_LOCATION_LIST_STATE: LocationListState = {
  query: "",
  addressFilter: "all",
  sort: "name",
  page: 1,
  pageSize: 20,
};

export const LOCATION_PAGE_SIZE_OPTIONS = [20, 50, 100] as const;

/**
 * Single source of family metadata (label + i18n blurb/unit keys). Pages
 * consume this instead of duplicating icon/blurb/unit maps per page.
 */
export interface LocationFamilyInfo {
  label: string;
  blurbKey: TranslationKey;
  unitKey: TranslationKey;
}

export const LOCATION_FAMILY_INFO: Record<LocationFamily, LocationFamilyInfo> =
  {
    spbu: {
      label: "SPBU",
      blurbKey: "location.family.spbu.blurb",
      unitKey: "location.family.spbu.unit",
    },
    lpg: {
      label: "LPG",
      blurbKey: "location.family.lpg.blurb",
      unitKey: "location.family.lpg.unit",
    },
    ev: {
      label: "EV Charging",
      blurbKey: "location.family.ev.blurb",
      unitKey: "location.family.ev.unit",
    },
    bright: {
      label: "Bright Store & Cafe",
      blurbKey: "location.family.bright.blurb",
      unitKey: "location.family.bright.unit",
    },
  };

const numberFormatters = new Map<string, Intl.NumberFormat>();

function getNumberFormatter(locale: string): Intl.NumberFormat {
  let formatter = numberFormatters.get(locale);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale);
    numberFormatters.set(locale, formatter);
  }
  return formatter;
}

/**
 * Formats a location count with the active locale's grouping. The locale
 * param accepts "id"/"en" (i18n Locale) or any BCP 47 tag; the default
 * preserves the historical id-ID behavior for existing call sites.
 */
export function formatLocationCount(
  value: number,
  locale: string = "id-ID"
): string {
  const tag = locale === "id" ? "id-ID" : locale === "en" ? "en-US" : locale;
  return getNumberFormatter(tag).format(value);
}

/** Rounded percentage of records with a usable address, or null if unknown. */
export function addressPercent(
  count: number,
  withAddress: number | undefined
): number | null {
  if (withAddress === undefined || count <= 0) return null;
  return Math.round((Math.min(withAddress, count) / count) * 100);
}

export function isLocationFamily(
  value: string | undefined
): value is LocationFamily {
  return (
    value !== undefined &&
    (LOCATION_FAMILIES as readonly string[]).includes(value)
  );
}

export function getLocationFamilyInfo(
  family: LocationFamily
): LocationFamilyInfo {
  return LOCATION_FAMILY_INFO[family];
}

export function getLocationFamilyPath(family: LocationFamily): string {
  return `/lokasi/${family}`;
}

export function isUsableAddress(value: string | null | undefined): boolean {
  const text = String(value ?? "").trim();
  return Boolean(text) && text !== "-" && text.toLowerCase() !== "null";
}

function makeShareKey(family: LocationFamily, parts: string[]): string {
  return JSON.stringify([family, ...parts]);
}

function mapsParts(
  subject: string,
  city: string | null | undefined,
  province: string | null | undefined
): string[] {
  return [subject, city ?? "", province ?? ""].filter(Boolean);
}

/**
 * Builds a Google Maps search query from the address text and the record's
 * already-known subject/city/province. This is a text handoff, not a pin.
 */
export function buildMapsQuery(
  record: Pick<LocationRecord, "address" | "mapsParts">
): string {
  if (!isUsableAddress(record.address)) return "";
  return [...record.mapsParts, record.address ?? ""]
    .map((part) => String(part ?? "").trim())
    .filter((part) => part && part !== "-")
    .join(", ");
}

export function buildMapsSearchUrl(record: LocationRecord): string {
  const query = buildMapsQuery(record);
  return query
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
    : "";
}

export function buildMapsRouteUrl(record: LocationRecord): string {
  const query = buildMapsQuery(record);
  return query
    ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(query)}`
    : "";
}

/** Max stops in a multi-stop handoff: 1 destination + 8 waypoints. */
export const MAX_ROUTE_STOPS = 9;

/**
 * Builds a Google Maps multi-stop route handoff (text destinations only, no
 * origin/coordinate math): the last usable stop is the destination and the
 * preceding stops become waypoints, in order. Records without an address
 * are skipped. Returns "" when fewer than two usable stops remain.
 */
export function buildMapsMultiStopRouteUrl(
  records: Array<Pick<LocationRecord, "address" | "mapsParts">>
): string {
  const stops = records
    .map((record) => buildMapsQuery(record))
    .filter(Boolean)
    .slice(0, MAX_ROUTE_STOPS);
  if (stops.length < 2) return "";
  const destination = stops[stops.length - 1];
  const waypoints = stops.slice(0, -1).map(encodeURIComponent).join("|");
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}&waypoints=${waypoints}`;
}

/** Prefilled mailto for reporting a wrong record (subject/body carry context). */
export function buildErrataMailto(record: LocationRecord): string {
  const subject = encodeURIComponent(
    `Koreksi data lokasi: ${record.title} (${record.id})`
  );
  const body = encodeURIComponent(
    [
      `Rekaman: ${record.title}`,
      `ID: ${record.id}`,
      `Jenis: ${record.kind}`,
      `Kota/Provinsi: ${[record.city, record.province].filter(Boolean).join(", ")}`,
      `Alamat saat ini: ${record.address ?? "-"}`,
      "",
      "Koreksi yang seharusnya:",
      "",
    ].join("\n")
  );
  return `mailto:?subject=${subject}&body=${body}`;
}

/** Prefilled mailto for reporting a broken location link. */
export function buildBrokenLinkMailto(url: string): string {
  const subject = encodeURIComponent("Tautan lokasi rusak");
  const body = encodeURIComponent(
    `Tautan yang bermasalah:\n${url}\n\nKeterangan:\n`
  );
  return `mailto:?subject=${subject}&body=${body}`;
}

/** List-page path hosting a record (used for search-result deep links). */
export function buildLocationRecordPath(args: {
  family: LocationFamily;
  provinceSlug?: string;
  citySlug?: string;
  slug?: string;
}): string {
  if (args.family === "spbu") {
    return `/lokasi/spbu/${args.provinceSlug ?? ""}/${args.citySlug ?? ""}`;
  }
  return `/lokasi/${args.family}/${args.slug ?? ""}`;
}

export function buildLocationShareUrl(record: LocationRecord): string {
  if (typeof window === "undefined") return "";
  const url = new URL(window.location.href);
  url.searchParams.set("record", record.shareKey);
  return url.toString();
}

/** Builds an O(1) shareKey → record index for a record list. */
export function indexRecordsByShareKey(
  records: LocationRecord[]
): Map<string, LocationRecord> {
  const map = new Map<string, LocationRecord>();
  for (const record of records) {
    if (!map.has(record.shareKey)) map.set(record.shareKey, record);
  }
  return map;
}

const shareKeyIndexCache = new WeakMap<
  LocationRecord[],
  Map<string, LocationRecord>
>();

/**
 * Finds a record by share key through a cached Map index (keyed by the
 * records array identity, so memoized lists stay O(1) per lookup).
 */
export function findRecordByShareKey(
  records: LocationRecord[],
  rawKey: string | null
): LocationRecord | null {
  if (!rawKey) return null;
  try {
    const parsed: unknown = JSON.parse(rawKey);
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    const normalized = JSON.stringify(parsed);
    let index = shareKeyIndexCache.get(records);
    if (!index) {
      index = indexRecordsByShareKey(records);
      shareKeyIndexCache.set(records, index);
    }
    return index.get(normalized) ?? null;
  } catch {
    return null;
  }
}

/** Drops duplicate records sharing a shareKey, keeping the first occurrence. */
export function dedupeByShareKey(records: LocationRecord[]): LocationRecord[] {
  const seen = new Set<string>();
  return records.filter((record) => {
    if (seen.has(record.shareKey)) return false;
    seen.add(record.shareKey);
    return true;
  });
}

export function normalizeSpbuRecords(
  payload: SpbuCityResponse
): LocationRecord[] {
  const records: LocationRecord[] = payload.outlets.map((outlet) => {
    const keyParts = [outlet.id];
    return {
      family: "spbu",
      shareKey: makeShareKey("spbu", keyParts),
      keyParts,
      id: outlet.id,
      title: `SPBU ${outlet.id}`,
      kind: "SPBU",
      address: outlet.address,
      city: payload.city,
      province: payload.province,
      badges: [],
      status: "SPBU",
      source: "MyPertamina",
      mapsParts: mapsParts(`SPBU ${outlet.id}`, payload.city, payload.province),
    };
  });
  return dedupeByShareKey(records);
}

export function normalizeLpgRecords(
  payload: LpgProvinceResponse
): LocationRecord[] {
  const records: LocationRecord[] = payload.locations.map((location) => {
    const keyParts = [
      location.name,
      location.city,
      location.address ?? "",
      payload.province,
    ];
    return {
      family: "lpg",
      shareKey: makeShareKey("lpg", keyParts),
      keyParts,
      id: location.id,
      title: location.name,
      kind: location.type || "LPG",
      address: location.address,
      city: location.city,
      province: payload.province,
      badges: [
        {
          label: location.type || "LPG",
          tone: "warn",
        },
      ],
      status: location.type || "LPG",
      source: "MyPertamina",
      mapsParts: mapsParts(location.name, location.city, payload.province),
    };
  });
  return dedupeByShareKey(records);
}

function evFacilityLabel(outlet: {
  id: string;
  spklu?: boolean;
  spbklu?: boolean;
}): string {
  const facilities = [
    outlet.spklu ? "SPKLU" : null,
    outlet.spbklu ? "SPBKLU" : null,
  ].filter(Boolean);
  return `${facilities.length ? facilities.join("/") : "EV Charging"} ${outlet.id}`;
}

export function normalizeEvRecords(
  payload: EvProvinceResponse
): LocationRecord[] {
  const records: LocationRecord[] = payload.outlets.map((outlet) => {
    const badges: LocationRecord["badges"] = [];
    if (outlet.spklu) {
      badges.push({
        label: outlet.spklu_brand ? `SPKLU · ${outlet.spklu_brand}` : "SPKLU",
        tone: "good" as const,
      });
    }
    if (outlet.spbklu) {
      badges.push({
        label: outlet.spbklu_brand
          ? `SPBKLU · ${outlet.spbklu_brand}`
          : "SPBKLU",
        tone: "warn" as const,
      });
    }

    const title = evFacilityLabel(outlet);
    const keyParts = [outlet.id];
    return {
      family: "ev",
      shareKey: makeShareKey("ev", keyParts),
      keyParts,
      id: outlet.id,
      title,
      kind: "EV Charging",
      address: outlet.address,
      city: outlet.city,
      province: payload.province,
      badges,
      status: badges.length ? "SPKLU / SPBKLU" : "—",
      source: "MyPertamina",
      mapsParts: mapsParts(title, outlet.city, payload.province),
    };
  });
  return dedupeByShareKey(records);
}

export function normalizeBrightRecords(
  payload: BrightCityResponse
): LocationRecord[] {
  const records: LocationRecord[] = payload.outlets.map((outlet) => {
    const kind = outlet.kind === "cafe" ? "Bright Cafe" : "Bright Store";
    const keyParts = [String(outlet.id)];
    return {
      family: "bright",
      shareKey: makeShareKey("bright", keyParts),
      keyParts,
      id: String(outlet.id),
      title: outlet.name,
      kind,
      address: outlet.address,
      city: outlet.city,
      province: null,
      badges: [{ label: kind, tone: "neutral" }],
      status: kind,
      source: "MyPertamina",
      mapsParts: mapsParts(outlet.name, outlet.city, null),
    };
  });
  return dedupeByShareKey(records);
}

export function buildLocationIndexItems(
  index: LocationIndexResponse
): LocationIndexItem[] {
  switch (index.family) {
    case "spbu":
      return Object.entries(index.provinces).map(([slug, entry]) => ({
        family: "spbu",
        slug,
        name: entry.name,
        count: entry.count,
        cityCount: Object.keys(entry.cities).length,
        addressCount: entry.address_count,
      }));
    case "lpg":
      return Object.entries(index.provinces).map(([slug, entry]) => ({
        family: "lpg",
        slug,
        name: entry.name,
        count: entry.count,
        agentCount: entry.agent_count,
        outletCount: entry.outlet_count,
        addressCount: entry.address_count,
      }));
    case "ev":
      return Object.entries(index.provinces).map(([slug, entry]) => ({
        family: "ev",
        slug,
        name: entry.name,
        count: entry.count,
        spkluCount: entry.spklu_count,
        spbkluCount: entry.spbklu_count,
        addressCount: entry.address_count,
      }));
    case "bright":
      return Object.entries(index.cities).map(([slug, entry]) => ({
        family: "bright",
        slug,
        name: entry.name,
        count: entry.count,
        stores: entry.stores,
        cafes: entry.cafes,
        addressCount: entry.address_count,
      }));
  }
}

export function matchesAddressFilter(
  record: LocationRecord,
  filter: AddressFilter
): boolean {
  if (filter === "all") return true;
  const usable = isUsableAddress(record.address);
  return filter === "with" ? usable : !usable;
}

export function filterLocationRecords(
  records: LocationRecord[],
  query: string,
  addressFilter: AddressFilter
): LocationRecord[] {
  return records.filter((record) => {
    if (!matchesAddressFilter(record, addressFilter)) return false;
    const haystack = [
      record.title,
      record.id,
      record.kind,
      record.address ?? "",
      record.city ?? "",
      record.province ?? "",
    ].join(" ");
    return matchesSearchQuery(haystack, query);
  });
}

export function sortLocationRecords(
  records: LocationRecord[],
  sort: LocationSort
): LocationRecord[] {
  return [...records].sort((a, b) => {
    if (sort === "address") {
      const aAddress = isUsableAddress(a.address) ? (a.address ?? "") : "";
      const bAddress = isUsableAddress(b.address) ? (b.address ?? "") : "";
      if (!aAddress && bAddress) return 1;
      if (aAddress && !bAddress) return -1;
      return aAddress.localeCompare(bAddress, "id");
    }
    if (sort === "city") {
      return (a.city ?? "").localeCompare(b.city ?? "", "id");
    }
    return a.title.localeCompare(b.title, "id");
  });
}
