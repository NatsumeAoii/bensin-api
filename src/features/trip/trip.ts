/**
 * Trip cost engine (PG-20 / NEW-03).
 *
 * Manual distance only: the caller types how far they will travel; this
 * module never geocodes, never calls a distance API, and never reads
 * coordinates (project constraint). All validation is total: any input,
 * including NaN, infinities, negatives, and absurd magnitudes, produces a
 * typed error instead of throwing, and every successful result is >= 0.
 */

export interface TripInput {
  /** One-way distance in kilometres, typed by the user. */
  distanceKm: number;
  /** Vehicle consumption in kilometres per litre. */
  consumptionKmPerLitre: number;
  /** Price per litre in rupiah, or null when the product is not sold there. */
  pricePerLitre: number | null;
  roundTrip: boolean;
}

export interface TripResult {
  /** Distance actually driven (one-way, or doubled for a round trip). */
  totalDistanceKm: number;
  fuelLitres: number;
  totalCostRupiah: number;
  /** Rupiah per 100 km at the selected price. */
  costPer100Km: number;
}

export type TripValidationError =
  "distance" | "consumption" | "price" | "priceUnavailable";

export type TripCalculation =
  | { ok: true; result: TripResult }
  | { ok: false; errors: TripValidationError[] };

export const TRIP_LIMITS = {
  maxDistanceKm: 20_000,
  minConsumptionKmPerLitre: 1,
  maxConsumptionKmPerLitre: 50,
  maxPricePerLitre: 200_000,
} as const;

function isFiniteInRange(value: number, min: number, max: number): boolean {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= min &&
    value <= max
  );
}

export function calculateTrip(input: TripInput): TripCalculation {
  const errors: TripValidationError[] = [];

  if (
    !isFiniteInRange(input.distanceKm, 0, TRIP_LIMITS.maxDistanceKm) ||
    input.distanceKm <= 0
  ) {
    errors.push("distance");
  }
  if (
    !isFiniteInRange(
      input.consumptionKmPerLitre,
      TRIP_LIMITS.minConsumptionKmPerLitre,
      TRIP_LIMITS.maxConsumptionKmPerLitre
    )
  ) {
    errors.push("consumption");
  }
  if (input.pricePerLitre === null || input.pricePerLitre === undefined) {
    errors.push("priceUnavailable");
  } else if (
    !isFiniteInRange(input.pricePerLitre, 0, TRIP_LIMITS.maxPricePerLitre)
  ) {
    errors.push("price");
  }

  if (errors.length > 0) return { ok: false, errors };

  const totalDistanceKm = input.roundTrip
    ? input.distanceKm * 2
    : input.distanceKm;
  const fuelLitres = totalDistanceKm / input.consumptionKmPerLitre;
  const totalCostRupiah = fuelLitres * (input.pricePerLitre ?? 0);
  const costPer100Km = (totalCostRupiah / totalDistanceKm) * 100;

  // Belt and braces: the validated inputs cannot produce negatives or
  // non-finite values, but a future edit must not silently break the
  // "never negative, never throws" contract either.
  const clamp = (value: number) =>
    Number.isFinite(value) && value > 0 ? value : 0;

  return {
    ok: true,
    result: {
      totalDistanceKm: clamp(totalDistanceKm),
      fuelLitres: clamp(fuelLitres),
      totalCostRupiah: clamp(totalCostRupiah),
      costPer100Km: clamp(costPer100Km),
    },
  };
}

/** Parses a user/URL numeric field; empty or garbage becomes NaN (invalid). */
export function parseTripNumber(raw: string): number {
  const trimmed = raw.trim().replace(",", ".");
  if (trimmed === "") return Number.NaN;
  return Number(trimmed);
}
