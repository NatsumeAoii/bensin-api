import { getRegion } from "@/utils/regions";
import type { IndonesiaCity } from "./indonesia-cities";

/**
 * Rough from–to distance estimation from two points.
 *
 * Method (offline, deterministic): great-circle (haversine) distance
 * between the two points, multiplied by a road factor that depends on
 * trip length — short hops wind through town (factor ~1.45), long
 * intercity runs on straighter roads (~1.15). The result is a band
 * (low…typical…high), never a single invented-precise number. When an
 * online router succeeds, `applyRoutedDistance` replaces the band's
 * centre with the real road distance while keeping a small detour band.
 */

export interface GeoPoint {
  lat: number;
  lng: number;
  label: string;
  provinceSlug?: string;
  /** Same bundled city on both ends (city-centre points coincide). */
  sameCityAsOther?: boolean;
}

export type RouteEstimateSource = "offline-estimate" | "routed";

export interface RouteEstimate {
  straightLineKm: number;
  roadKmLow: number;
  roadKmTypical: number;
  roadKmHigh: number;
  /** Moving-time estimate at the band's typical average speed, hours. */
  durationHoursTypical: number;
  /** Optimistic end (short band, faster average), hours. */
  durationHoursLow: number;
  /** Pessimistic end (long band, slower average, no rest stops), hours. */
  durationHoursHigh: number;
  /** Points are (nearly) the same place; treat the band as in-town only. */
  samePoint: boolean;
  /** Different island groups: sea crossing/ferry likely, band is rougher. */
  involvesSeaLikely: boolean;
  source: RouteEstimateSource;
}

const EARTH_RADIUS_KM = 6371;

function isValidLat(value: number): boolean {
  return Number.isFinite(value) && value >= -90 && value <= 90;
}
function isValidLng(value: number): boolean {
  return Number.isFinite(value) && value >= -180 && value <= 180;
}

/** Great-circle distance in km; NaN for invalid coordinates. */
export function haversineKm(a: GeoPoint, b: GeoPoint): number {
  if (
    !isValidLat(a.lat) ||
    !isValidLng(a.lng) ||
    !isValidLat(b.lat) ||
    !isValidLng(b.lng)
  ) {
    return Number.NaN;
  }
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

interface RoadBand {
  /** Straight-line km ceiling for this band (Infinity = longest trips). */
  maxStraightKm: number;
  low: number;
  typical: number;
  high: number;
}

/** Road-factor bands by straight-line distance. */
const ROAD_BANDS: readonly RoadBand[] = [
  { maxStraightKm: 10, low: 1.25, typical: 1.45, high: 1.9 },
  { maxStraightKm: 50, low: 1.18, typical: 1.32, high: 1.55 },
  { maxStraightKm: 300, low: 1.12, typical: 1.25, high: 1.42 },
  { maxStraightKm: 1000, low: 1.08, typical: 1.18, high: 1.32 },
  { maxStraightKm: Infinity, low: 1.06, typical: 1.15, high: 1.3 },
];

/** Typical moving average speed (km/h) by road distance. */
function typicalSpeedKmh(roadKm: number): number {
  if (roadKm < 20) return 27;
  if (roadKm < 100) return 38;
  if (roadKm < 400) return 50;
  return 58;
}

function seaLikely(from: GeoPoint, to: GeoPoint): boolean {
  const a = from.provinceSlug ? getRegion(from.provinceSlug) : null;
  const b = to.provinceSlug ? getRegion(to.provinceSlug) : null;
  return a !== null && b !== null && a !== b;
}

/**
 * Estimates the road distance/duration between two points.
 * Returns null only when coordinates are invalid; identical points yield
 * an in-town band flagged with `samePoint`.
 */
export function estimateRoute(
  from: GeoPoint,
  to: GeoPoint
): RouteEstimate | null {
  const straight = haversineKm(from, to);
  if (!Number.isFinite(straight)) return null;

  const samePoint =
    straight < 1 ||
    (from.sameCityAsOther === true && to.sameCityAsOther === true);

  let low: number;
  let typical: number;
  let high: number;
  if (straight < 1) {
    // Same city centre to itself, or two addresses a few hundred metres
    // apart: a rough in-town hop, flagged so the UI can say so.
    low = 2;
    typical = 5;
    high = 15;
  } else {
    const band =
      ROAD_BANDS.find((b) => straight <= b.maxStraightKm) ??
      ROAD_BANDS[ROAD_BANDS.length - 1];
    low = straight * band.low;
    typical = straight * band.typical;
    high = straight * band.high;
  }

  const speed = typicalSpeedKmh(typical);
  return {
    straightLineKm: straight,
    roadKmLow: low,
    roadKmTypical: typical,
    roadKmHigh: high,
    durationHoursTypical: typical / speed,
    durationHoursLow: low / (speed * 1.2),
    durationHoursHigh: high / (speed * 0.8),
    samePoint,
    involvesSeaLikely: seaLikely(from, to),
    source: "offline-estimate",
  };
}

/**
 * Upgrades an offline estimate with a real routed distance (OSRM):
 * the routed km becomes the centre, with a small detour band around it.
 * Invalid routed values leave the base estimate untouched.
 */
export function applyRoutedDistance(
  base: RouteEstimate,
  routedKm: number,
  routedDurationSeconds?: number
): RouteEstimate {
  if (!Number.isFinite(routedKm) || routedKm <= 0) return base;
  const typical = routedKm;
  const low = routedKm * 0.95;
  const high = routedKm * 1.1;
  const speed = typicalSpeedKmh(typical);
  const hasDuration =
    routedDurationSeconds !== undefined &&
    Number.isFinite(routedDurationSeconds) &&
    routedDurationSeconds > 0;
  const durationTypical = hasDuration
    ? (routedDurationSeconds as number) / 3600
    : typical / speed;
  return {
    ...base,
    roadKmLow: low,
    roadKmTypical: typical,
    roadKmHigh: high,
    durationHoursTypical: durationTypical,
    durationHoursLow: hasDuration
      ? durationTypical * 0.85
      : low / (speed * 1.2),
    durationHoursHigh: hasDuration
      ? durationTypical * 1.3
      : high / (speed * 0.8),
    samePoint: false,
    source: "routed",
  };
}

export function pointFromCity(city: IndonesiaCity, label: string): GeoPoint {
  return {
    lat: city.lat,
    lng: city.lng,
    label,
    provinceSlug: city.provinceSlug,
  };
}

/** Splits decimal hours into whole hours + remaining minutes for display. */
export function splitDuration(hours: number): {
  hours: number;
  minutes: number;
} {
  if (!Number.isFinite(hours) || hours < 0) return { hours: 0, minutes: 0 };
  const totalMinutes = Math.round(hours * 60);
  return {
    hours: Math.floor(totalMinutes / 60),
    minutes: totalMinutes % 60,
  };
}
