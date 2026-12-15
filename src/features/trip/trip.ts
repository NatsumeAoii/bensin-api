/**
 * Trip cost engine (PG-20 / NEW-03, extended with route estimates).
 *
 * The core calculation stays pure and total: any input, including NaN,
 * infinities, negatives, and absurd magnitudes, produces a typed error
 * instead of throwing, and every successful result is >= 0.
 *
 * Distance itself may now come from three sources, resolved by the caller:
 * typed manually, estimated offline from bundled city-centre coordinates
 * (`route-estimate.ts`), or — only on an explicit user search — from an
 * address lookup (`address-search.ts`). This module never fetches anything;
 * it only ever sees numbers.
 */

export interface TripInput {
  /** One-way distance in kilometres. */
  distanceKm: number;
  /** Vehicle consumption in kilometres per litre (1–100). */
  consumptionKmPerLitre: number;
  /** Price per litre in rupiah, or null when the product is not sold there. */
  pricePerLitre: number | null;
  roundTrip: boolean;
  /**
   * Optional fuel-tank capacity in litres. When present and valid, the
   * result gains the range of one full tank and how many en-route refuels
   * the trip needs. `null`/`undefined` means "not given".
   */
  tankCapacityLitres?: number | null;
  /**
   * Fuel already in the tank at departure, in litres. When a tank capacity
   * is also given, en-route refuels are counted from this starting level
   * instead of assuming a full tank. `null`/`undefined` means "not given"
   * (treated as a full tank).
   */
  startingFuelLitres?: number | null;
  /**
   * Fuel family used for the rough CO₂ figure. Defaults to petrol.
   * Diesel products (Dex/Solar lines) pass `"diesel"` from the page.
   */
  fuelKind?: "petrol" | "diesel";
}

export interface TripResult {
  /** Distance actually driven (one-way, or doubled for a round trip). */
  totalDistanceKm: number;
  fuelLitres: number;
  totalCostRupiah: number;
  /** Rupiah per 100 km at the selected price. */
  costPer100Km: number;
  /** Rupiah per single kilometre at the selected price. */
  costPerKmRupiah: number;
  /** Consumption expressed the other way round: litres per 100 km. */
  litresPer100Km: number;
  /** Fuel/cost for the one-way leg alone (before any round-trip doubling). */
  oneWayFuelLitres: number;
  oneWayCostRupiah: number;
  /**
   * Rough total-cost band when real-world consumption drifts ±15% around
   * the entered figure (traffic, load, weather, riding style). `low` is
   * the frugal end (less fuel), `high` the thirsty end.
   */
  costRangeRupiah: { low: number; high: number };
  /** Total cost plus a 10% contingency buffer, for budgeting. */
  budgetWithBufferRupiah: number;
  /** Rough tank-to-empty range, or null when no tank capacity was given. */
  rangePerTankKm: number | null;
  /**
   * En-route refuels needed from the starting fuel level (a full tank when
   * none was given): 0 when the fuel on board covers the whole trip,
   * otherwise one stop per further tankful. Null when no tank capacity
   * was given.
   */
  refuelsNeeded: number | null;
  /** Rough CO₂ from burning the trip fuel, in kilograms. */
  co2Kg: number;
}

export type TripValidationError =
  | "distance"
  | "consumption"
  | "price"
  | "priceUnavailable"
  | "tank"
  | "startFuel";

export type TripCalculation =
  | { ok: true; result: TripResult }
  | { ok: false; errors: TripValidationError[] };

export const TRIP_LIMITS = {
  maxDistanceKm: 20_000,
  minConsumptionKmPerLitre: 1,
  /** Raised from 50 to 100 km/litre: frugal hybrids/small bikes exceed 50. */
  maxConsumptionKmPerLitre: 100,
  maxPricePerLitre: 200_000,
  minTankLitres: 0.5,
  maxTankLitres: 500,
} as const;

/** Assumptions behind the informative extras; exported so UI/tests agree. */
export const TRIP_ASSUMPTIONS = {
  /** Real-world consumption drift used for the cost band (±15%). */
  consumptionVariance: 0.15,
  /** Contingency added for the suggested budget figure (+10%). */
  budgetBuffer: 0.1,
  /** Petrol burns ≈2.31 kg CO₂ per litre; diesel ≈2.68 kg per litre. */
  co2KgPerLitre: { petrol: 2.31, diesel: 2.68 } as const,
} as const;

function isFiniteInRange(value: number, min: number, max: number): boolean {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= min &&
    value <= max
  );
}

/** 40 km/litre ⇄ 2.5 litres/100 km. Non-positive/non-finite input → NaN. */
export function kmPerLitreToLitresPer100Km(kmPerLitre: number): number {
  if (!Number.isFinite(kmPerLitre) || kmPerLitre <= 0) return Number.NaN;
  return 100 / kmPerLitre;
}

/** 2.5 litres/100 km ⇄ 40 km/litre. Non-positive/non-finite input → NaN. */
export function litresPer100KmToKmPerLitre(litresPer100Km: number): number {
  if (!Number.isFinite(litresPer100Km) || litresPer100Km <= 0) {
    return Number.NaN;
  }
  return 100 / litresPer100Km;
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

  const tank = input.tankCapacityLitres;
  const hasTank = tank !== null && tank !== undefined;
  const tankValid =
    hasTank &&
    isFiniteInRange(tank, TRIP_LIMITS.minTankLitres, TRIP_LIMITS.maxTankLitres);
  if (hasTank && !tankValid) {
    errors.push("tank");
  }

  const startFuel = input.startingFuelLitres;
  const hasStartFuel = startFuel !== null && startFuel !== undefined;
  if (hasStartFuel) {
    const startValid = isFiniteInRange(startFuel, 0, TRIP_LIMITS.maxTankLitres);
    // A starting level above the tank's capacity cannot happen physically.
    const withinTank = !tankValid || (startFuel as number) <= (tank as number);
    if (!startValid || !withinTank) {
      errors.push("startFuel");
    }
  }

  if (errors.length > 0) return { ok: false, errors };

  const price = input.pricePerLitre ?? 0;
  const oneWayDistanceKm = input.distanceKm;
  const totalDistanceKm = input.roundTrip
    ? oneWayDistanceKm * 2
    : oneWayDistanceKm;
  const fuelLitres = totalDistanceKm / input.consumptionKmPerLitre;
  const oneWayFuelLitres = oneWayDistanceKm / input.consumptionKmPerLitre;
  const totalCostRupiah = fuelLitres * price;
  const costPer100Km = (totalCostRupiah / totalDistanceKm) * 100;

  // Belt and braces: the validated inputs cannot produce negatives or
  // non-finite values, but a future edit must not silently break the
  // "never negative, never throws" contract either.
  const clamp = (value: number) =>
    Number.isFinite(value) && value > 0 ? value : 0;

  const variance = TRIP_ASSUMPTIONS.consumptionVariance;
  const co2Factor =
    input.fuelKind === "diesel"
      ? TRIP_ASSUMPTIONS.co2KgPerLitre.diesel
      : TRIP_ASSUMPTIONS.co2KgPerLitre.petrol;

  const safeTank = tankValid ? (tank as number) : null;
  const hasValidStartFuel =
    hasStartFuel &&
    isFiniteInRange(startFuel, 0, TRIP_LIMITS.maxTankLitres) &&
    (safeTank === null || (startFuel as number) <= safeTank);
  const safeStartFuel = hasValidStartFuel ? (startFuel as number) : null;

  return {
    ok: true,
    result: {
      totalDistanceKm: clamp(totalDistanceKm),
      fuelLitres: clamp(fuelLitres),
      totalCostRupiah: clamp(totalCostRupiah),
      costPer100Km: clamp(costPer100Km),
      costPerKmRupiah: clamp(totalCostRupiah / totalDistanceKm),
      litresPer100Km: clamp(
        kmPerLitreToLitresPer100Km(input.consumptionKmPerLitre)
      ),
      oneWayFuelLitres: clamp(oneWayFuelLitres),
      oneWayCostRupiah: clamp(oneWayFuelLitres * price),
      costRangeRupiah: {
        low: clamp((fuelLitres / (1 + variance)) * price),
        high: clamp((fuelLitres / (1 - variance)) * price),
      },
      budgetWithBufferRupiah: clamp(
        totalCostRupiah * (1 + TRIP_ASSUMPTIONS.budgetBuffer)
      ),
      rangePerTankKm:
        safeTank === null
          ? null
          : clamp(safeTank * input.consumptionKmPerLitre),
      refuelsNeeded:
        safeTank === null
          ? null
          : (() => {
              const onBoard = safeStartFuel ?? safeTank;
              const stillNeeded = Math.max(0, fuelLitres - onBoard);
              return stillNeeded === 0 ? 0 : Math.ceil(stillNeeded / safeTank);
            })(),
      co2Kg: clamp(fuelLitres * co2Factor),
    },
  };
}

/**
 * Parses a user/URL numeric field; empty or garbage becomes NaN (invalid).
 *
 * Both Indonesian (id-ID: `.` thousands, `,` decimal) and plain
 * programming-style input are accepted, because the audience types both:
 * - `1.000` → 1000, `1.000,5` → 1000.5, `12,5` → 12.5, `4.2` → 4.2
 * - `1,000.5` → 1000.5 (last separator wins as the decimal point)
 * A single dot followed by exactly three digits is a thousands group
 * (`10.000` km), except after a leading zero (`0.500` → 0.5).
 */
export function parseTripNumber(raw: string): number {
  const cleaned = raw.trim().replace(/\s+/g, "");
  if (cleaned === "") return Number.NaN;

  const hasDot = cleaned.includes(".");
  const hasComma = cleaned.includes(",");

  if (hasDot && hasComma) {
    const decimalSep =
      cleaned.lastIndexOf(".") > cleaned.lastIndexOf(",") ? "." : ",";
    const thousandSep = decimalSep === "." ? "," : ".";
    return Number(cleaned.split(thousandSep).join("").replace(decimalSep, "."));
  }

  const sep = hasDot ? "." : hasComma ? "," : null;
  if (sep === null) return Number(cleaned);

  const parts = cleaned.split(sep);
  if (parts.length > 2) {
    // Repeated separator: thousands groups, unless the final group is not
    // three digits, in which case the last separator is the decimal point.
    const last = parts[parts.length - 1];
    if (last.length === 3) return Number(parts.join(""));
    return Number(`${parts.slice(0, -1).join("")}.${last}`);
  }

  const [intPart, fracPart] = parts;
  if (
    sep === "." &&
    fracPart.length === 3 &&
    intPart !== "" &&
    intPart !== "0" &&
    intPart !== "-0"
  ) {
    // id-ID thousands group: "1.000" is one thousand, not one.
    return Number(`${intPart}${fracPart}`);
  }
  return Number(`${intPart}.${fracPart}`);
}

export interface ProductCostComparison {
  product: string;
  pricePerLitre: number;
  /** Cost of the currently-set fuel litres at this product's price. */
  costRupiah: number;
  /** Signed difference vs the selected product's cost (negative = cheaper). */
  deltaVsSelectedRupiah: number;
}

/**
 * "What would this same trip cost on the other fuels sold here?" —
 * pure helper for the comparison strip. Products without a usable price
 * are dropped; ties keep the caller's order after the sort by cost.
 */
export function compareProductCosts(
  products: ReadonlyArray<{ product: string; pricePerLitre: number | null }>,
  fuelLitres: number,
  selectedProduct: string
): ProductCostComparison[] {
  if (!Number.isFinite(fuelLitres) || fuelLitres < 0) return [];
  const rows: ProductCostComparison[] = [];
  let selectedCost: number | null = null;
  for (const entry of products) {
    if (
      entry.pricePerLitre === null ||
      !Number.isFinite(entry.pricePerLitre) ||
      entry.pricePerLitre < 0
    ) {
      continue;
    }
    const costRupiah = entry.pricePerLitre * fuelLitres;
    if (entry.product === selectedProduct) selectedCost = costRupiah;
    rows.push({
      product: entry.product,
      pricePerLitre: entry.pricePerLitre,
      costRupiah,
      deltaVsSelectedRupiah: 0,
    });
  }
  if (selectedCost === null) return [];
  for (const row of rows) {
    row.deltaVsSelectedRupiah = row.costRupiah - selectedCost;
  }
  rows.sort((a, b) => a.costRupiah - b.costRupiah);
  return rows;
}

/** Diesel fuel lines burn diesel; everything else on the board is petrol. */
export function fuelKindForProduct(product: string): "petrol" | "diesel" {
  const name = product.toUpperCase();
  return name.includes("DEX") || name.includes("SOLAR") ? "diesel" : "petrol";
}
