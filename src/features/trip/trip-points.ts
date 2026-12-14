import {
  cityLabel,
  matchCityInText,
  type IndonesiaCity,
} from "./indonesia-cities";
import { pointFromCity, type GeoPoint } from "./route-estimate";

/** One from/to endpoint as stored in the trip page URL. */
export interface EndpointState {
  text: string;
  /** Resolved online address point, encoded for the URL. */
  lat: string;
  lng: string;
  label: string;
}

export type ResolvedTripPoint =
  (GeoPoint & { city: IndonesiaCity | null }) | null;

/**
 * Resolves one endpoint to coordinates: an explicitly searched address
 * point wins, otherwise a bundled city matched inside the typed text
 * ("Jl. Asia Afrika, Bandung"). Null when neither applies.
 */
export function resolveTripPoint(
  endpoint: EndpointState,
  provinceNameForSlug: (slug: string) => string
): ResolvedTripPoint {
  const lat = Number(endpoint.lat);
  const lng = Number(endpoint.lng);
  if (
    endpoint.lat !== "" &&
    endpoint.lng !== "" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  ) {
    return {
      lat,
      lng,
      label: endpoint.label || endpoint.text,
      city: null,
    };
  }
  const city = matchCityInText(endpoint.text);
  if (!city) return null;
  return {
    ...pointFromCity(
      city,
      cityLabel(city, provinceNameForSlug(city.provinceSlug))
    ),
    city,
  };
}
