import type { GeoPoint } from "./route-estimate";

/**
 * Optional online address lookup + driving route, used only when the user
 * explicitly searches an address that no bundled city matches.
 *
 * - Geocoding: OpenStreetMap Nominatim (no key; usage policy ≈1 req/s,
 *   so the UI calls this from a button, never per keystroke).
 * - Routing: OSRM public demo server driving profile.
 *
 * Everything here is failure-tolerant: invalid payloads, network errors,
 * and aborts resolve to `[]`/`null` instead of throwing, so the offline
 * estimate (or manual distance) always remains available. Fetch is
 * injectable for tests.
 */

export interface AddressSuggestion {
  id: string;
  /** Full display name from the geocoder, e.g. "Jl. … , Bandung, …". */
  label: string;
  /** Shortened first-two-parts label for chips/inputs. */
  shortLabel: string;
  lat: number;
  lng: number;
}

export interface RoutedDistance {
  distanceKm: number;
  durationSeconds: number;
}

type FetchFn = (
  input: string,
  init?: { headers?: Record<string, string>; signal?: AbortSignal }
) => Promise<{ ok: boolean; status?: number; json: () => Promise<unknown> }>;

export interface AddressSearchOptions {
  fetchFn?: FetchFn;
  signal?: AbortSignal;
  limit?: number;
}

const NOMINATIM_ENDPOINT = "https://nominatim.openstreetmap.org/search";
const OSRM_ENDPOINT = "https://router.project-osrm.org/route/v1/driving";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function validLatLng(
  lat: unknown,
  lng: unknown
): { lat: number; lng: number } | null {
  const latN = typeof lat === "string" ? Number(lat) : lat;
  const lngN = typeof lng === "string" ? Number(lng) : lng;
  if (
    typeof latN !== "number" ||
    typeof lngN !== "number" ||
    !Number.isFinite(latN) ||
    !Number.isFinite(lngN) ||
    latN < -90 ||
    latN > 90 ||
    lngN < -180 ||
    lngN > 180
  ) {
    return null;
  }
  return { lat: latN, lng: lngN };
}

/** Pure parser for Nominatim `jsonv2` payloads; drops unusable rows. */
export function parseNominatimResults(
  payload: unknown,
  limit = 5
): AddressSuggestion[] {
  if (!Array.isArray(payload)) return [];
  const out: AddressSuggestion[] = [];
  const seen = new Set<string>();
  for (const row of payload) {
    if (out.length >= Math.max(0, limit)) break;
    if (!isRecord(row)) continue;
    const point = validLatLng(row.lat, row.lon);
    if (!point) continue;
    const label =
      typeof row.display_name === "string" ? row.display_name.trim() : "";
    if (label === "") continue;
    const key = `${point.lat.toFixed(4)},${point.lng.toFixed(4)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const parts = label
      .split(",")
      .map((p) => p.trim())
      .filter(Boolean);
    out.push({
      id:
        typeof row.place_id === "number" || typeof row.place_id === "string"
          ? String(row.place_id)
          : `${point.lat},${point.lng}`,
      label,
      shortLabel: parts.slice(0, 3).join(", ") || label,
      lat: point.lat,
      lng: point.lng,
    });
  }
  return out;
}

/**
 * Searches addresses in Indonesia via Nominatim. Queries shorter than
 * 3 characters and any failure return an empty list. Never throws.
 */
export async function searchAddresses(
  query: string,
  options: AddressSearchOptions = {}
): Promise<AddressSuggestion[]> {
  const q = query.trim();
  if (q.length < 3) return [];
  const fetchFn =
    options.fetchFn ?? (globalThis.fetch.bind(globalThis) as FetchFn);
  const limit = Math.min(10, Math.max(1, options.limit ?? 5));
  const url =
    `${NOMINATIM_ENDPOINT}?format=jsonv2&addressdetails=1` +
    `&limit=${limit}&countrycodes=id&q=${encodeURIComponent(q)}`;
  try {
    const response = await fetchFn(url, {
      headers: { Accept: "application/json" },
      signal: options.signal,
    });
    if (!response.ok) return [];
    const payload: unknown = await response.json();
    return parseNominatimResults(payload, limit);
  } catch {
    return [];
  }
}

/** Pure parser for OSRM route payloads; null when no usable route. */
export function parseOsrmRoute(payload: unknown): RoutedDistance | null {
  if (!isRecord(payload) || payload.code !== "Ok") return null;
  const routes = payload.routes;
  if (!Array.isArray(routes) || routes.length === 0) return null;
  const first: unknown = routes[0];
  if (!isRecord(first)) return null;
  const distanceM = first.distance;
  const durationS = first.duration;
  if (
    typeof distanceM !== "number" ||
    !Number.isFinite(distanceKmFromMetres(distanceM)) ||
    distanceM <= 0
  ) {
    return null;
  }
  return {
    distanceKm: distanceM / 1000,
    durationSeconds:
      typeof durationS === "number" &&
      Number.isFinite(durationS) &&
      durationS > 0
        ? durationS
        : 0,
  };
}

function distanceKmFromMetres(metres: number): number {
  return metres / 1000;
}

/**
 * Real driving distance/duration between two points via OSRM.
 * Returns null on any failure (offline, no road route, invalid input) —
 * callers keep the offline estimate. Never throws.
 */
export async function fetchDrivingRoute(
  from: Pick<GeoPoint, "lat" | "lng">,
  to: Pick<GeoPoint, "lat" | "lng">,
  options: AddressSearchOptions = {}
): Promise<RoutedDistance | null> {
  if (validLatLng(from.lat, from.lng) === null) return null;
  if (validLatLng(to.lat, to.lng) === null) return null;
  const fetchFn =
    options.fetchFn ?? (globalThis.fetch.bind(globalThis) as FetchFn);
  const url =
    `${OSRM_ENDPOINT}/${from.lng},${from.lat};${to.lng},${to.lat}` +
    `?overview=false&steps=false`;
  try {
    const response = await fetchFn(url, {
      headers: { Accept: "application/json" },
      signal: options.signal,
    });
    if (!response.ok) return null;
    const payload: unknown = await response.json();
    return parseOsrmRoute(payload);
  } catch {
    return null;
  }
}
