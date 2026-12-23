export const VEHICLE_CATEGORIES = [
  "matic",
  "bebek",
  "sport",
  "naked",
  "trail",
  "adventure",
  "cruiser",
  "retro",
  "car",
] as const;
export type VehicleCategory = (typeof VEHICLE_CATEGORIES)[number];

export type VehicleSourceBasis =
  | "manufacturer"
  | "press-test"
  | "owner-reports"
  | "mixed";

export interface VehicleTemplate {
  id: string;
  brand: string;
  model: string;
  /** Display name `${brand} ${model}`. */
  label: string;
  displacementCc: number;
  /** Typical mixed-use consumption, km/litre. */
  kmPerLitre: number;
  /** Thirsty end of the observed band, km/litre. */
  kmPerLitreLow: number;
  /** Frugal end of the observed band, km/litre. */
  kmPerLitreHigh: number;
  category: VehicleCategory;
  /** Factory tank capacity in litres, when confidently known. */
  tankLitres: number | null;
  source: VehicleSourceBasis;
}

/**
 * Compact row format for vehicle data files.
 * [brand, model, cc, typicalKmPerL, lowKmPerL, highKmPerL, category, tankLitres, source]
 */
export type VehicleRow = [
  brand: string,
  model: string,
  displacementCc: number,
  kmPerLitre: number,
  kmPerLitreLow: number,
  kmPerLitreHigh: number,
  category: VehicleCategory,
  tankLitres: number | null,
  source: VehicleSourceBasis,
];
