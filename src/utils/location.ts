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
} from "@/types/location";

export type AddressFilter = "all" | "with" | "without";
export type LocationSort = "name" | "city" | "address";

export interface LocationFamilyInfo {
  label: string;
}

export const LOCATION_FAMILY_INFO: Record<LocationFamily, LocationFamilyInfo> =
  {
    spbu: { label: "SPBU" },
    lpg: { label: "LPG" },
    ev: { label: "EV Charging" },
    bright: { label: "Bright Store & Cafe" },
  };

const numberFormatter = new Intl.NumberFormat("id-ID");

export function formatLocationCount(value: number): string {
  return numberFormatter.format(value);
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
export function buildMapsQuery(record: LocationRecord): string {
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

export function buildLocationShareUrl(record: LocationRecord): string {
  if (typeof window === "undefined") return "";
  const url = new URL(window.location.href);
  url.searchParams.set("record", record.shareKey);
  return url.toString();
}

export function findRecordByShareKey(
  records: LocationRecord[],
  rawKey: string | null
): LocationRecord | null {
  if (!rawKey) return null;
  try {
    const parsed: unknown = JSON.parse(rawKey);
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    const normalized = JSON.stringify(parsed);
    return records.find((record) => record.shareKey === normalized) ?? null;
  } catch {
    return null;
  }
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      // The textarea fallback is unavailable in this browser.
    }
    area.remove();
    return ok;
  }
}

export function normalizeSpbuRecords(
  payload: SpbuCityResponse
): LocationRecord[] {
  return payload.outlets.map((outlet) => {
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
}

export function normalizeLpgRecords(
  payload: LpgProvinceResponse
): LocationRecord[] {
  return payload.locations.map((location) => {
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
  return payload.outlets.map((outlet) => {
    const badges = [];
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
}

export function normalizeBrightRecords(
  payload: BrightCityResponse
): LocationRecord[] {
  return payload.outlets.map((outlet) => {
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
      }));
    case "lpg":
      return Object.entries(index.provinces).map(([slug, entry]) => ({
        family: "lpg",
        slug,
        name: entry.name,
        count: entry.count,
        agentCount: entry.agent_count,
        outletCount: entry.outlet_count,
      }));
    case "ev":
      return Object.entries(index.provinces).map(([slug, entry]) => ({
        family: "ev",
        slug,
        name: entry.name,
        count: entry.count,
        spkluCount: entry.spklu_count,
        spbkluCount: entry.spbklu_count,
      }));
    case "bright":
      return Object.entries(index.cities).map(([slug, entry]) => ({
        family: "bright",
        slug,
        name: entry.name,
        count: entry.count,
        stores: entry.stores,
        cafes: entry.cafes,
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
  const normalized = query.slice(0, 100).trim().toLowerCase();
  return records.filter((record) => {
    if (!matchesAddressFilter(record, addressFilter)) return false;
    if (!normalized) return true;
    return [
      record.title,
      record.id,
      record.kind,
      record.address ?? "",
      record.city ?? "",
      record.province ?? "",
    ]
      .join(" ")
      .toLowerCase()
      .includes(normalized);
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
