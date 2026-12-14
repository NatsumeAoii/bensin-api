import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import {
  calculateTrip,
  compareProductCosts,
  fuelKindForProduct,
  kmPerLitreToLitresPer100Km,
  litresPer100KmToKmPerLitre,
  parseTripNumber,
  type TripInput,
} from "@/features/trip/trip";

const valid: TripInput = {
  distanceKm: 100,
  consumptionKmPerLitre: 10,
  pricePerLitre: 12_500,
  roundTrip: false,
};

describe("Trip calculator engine (PG-20/NEW-03)", () => {
  it("computes fuel, total cost, and cost per 100 km", () => {
    const result = calculateTrip(valid);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.result.totalDistanceKm).toBe(100);
    expect(result.result.fuelLitres).toBe(10);
    expect(result.result.totalCostRupiah).toBe(125_000);
    expect(result.result.costPer100Km).toBe(125_000);
  });

  it("round trip doubles distance, fuel, and cost", () => {
    const result = calculateTrip({ ...valid, roundTrip: true });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.result.totalDistanceKm).toBe(200);
    expect(result.result.fuelLitres).toBe(20);
    expect(result.result.totalCostRupiah).toBe(250_000);
  });

  it("a zero price is valid and yields zero cost", () => {
    const result = calculateTrip({ ...valid, pricePerLitre: 0 });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.result.totalCostRupiah).toBe(0);
  });

  it.each([
    ["zero distance", { ...valid, distanceKm: 0 }, "distance"],
    ["negative distance", { ...valid, distanceKm: -5 }, "distance"],
    ["huge distance", { ...valid, distanceKm: 1e9 }, "distance"],
    ["NaN distance", { ...valid, distanceKm: Number.NaN }, "distance"],
    [
      "infinite distance",
      { ...valid, distanceKm: Number.POSITIVE_INFINITY },
      "distance",
    ],
    ["zero consumption", { ...valid, consumptionKmPerLitre: 0 }, "consumption"],
    [
      "negative consumption",
      { ...valid, consumptionKmPerLitre: -2 },
      "consumption",
    ],
    [
      "absurd consumption",
      { ...valid, consumptionKmPerLitre: 500 },
      "consumption",
    ],
    ["negative price", { ...valid, pricePerLitre: -100 }, "price"],
    ["NaN price", { ...valid, pricePerLitre: Number.NaN }, "price"],
    [
      "unavailable price",
      { ...valid, pricePerLitre: null },
      "priceUnavailable",
    ],
  ])("rejects %s", (_label, input, kind) => {
    const result = calculateTrip(input as TripInput);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors).toContain(kind);
  });

  it("collects multiple errors at once", () => {
    const result = calculateTrip({
      distanceKm: -1,
      consumptionKmPerLitre: 0,
      pricePerLitre: null,
      roundTrip: false,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors).toEqual(
        expect.arrayContaining(["distance", "consumption", "priceUnavailable"])
      );
    }
  });

  it("property: 200 random inputs never throw and successes stay >= 0", () => {
    const numberArb = fc.oneof(
      fc.double({ min: -1000, max: 1_000_000 }),
      fc.constant(Number.NaN),
      fc.constant(Number.POSITIVE_INFINITY),
      fc.constant(Number.NEGATIVE_INFINITY),
      fc.constant(null)
    );
    fc.assert(
      fc.property(
        fc.record({
          distanceKm: numberArb,
          consumptionKmPerLitre: numberArb,
          pricePerLitre: numberArb,
          roundTrip: fc.boolean(),
        }),
        (input) => {
          const result = calculateTrip(input as TripInput);
          if (!result.ok) {
            expect(result.errors.length).toBeGreaterThan(0);
            return;
          }
          const { result: r } = result;
          expect(r.totalDistanceKm).toBeGreaterThanOrEqual(0);
          expect(r.fuelLitres).toBeGreaterThanOrEqual(0);
          expect(r.totalCostRupiah).toBeGreaterThanOrEqual(0);
          expect(r.costPer100Km).toBeGreaterThanOrEqual(0);
          expect(Number.isFinite(r.totalCostRupiah)).toBe(true);
        }
      ),
      { numRuns: 200 }
    );
  });

  it("accepts consumption up to 100 km/litre (raised from 50)", () => {
    const at100 = calculateTrip({ ...valid, consumptionKmPerLitre: 100 });
    expect(at100.ok).toBe(true);
    const over100 = calculateTrip({ ...valid, consumptionKmPerLitre: 100.5 });
    expect(over100.ok).toBe(false);
    if (!over100.ok) expect(over100.errors).toContain("consumption");
  });

  it("reports enriched figures: per-km, l/100km, range band, buffer, CO2", () => {
    const result = calculateTrip(valid);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const r = result.result;
    expect(r.costPerKmRupiah).toBe(1250);
    expect(r.litresPer100Km).toBe(10);
    expect(r.oneWayFuelLitres).toBe(10);
    expect(r.oneWayCostRupiah).toBe(125_000);
    // ±15% consumption band around 125.000
    expect(r.costRangeRupiah.low).toBeCloseTo(125_000 / 1.15, 0);
    expect(r.costRangeRupiah.high).toBeCloseTo(125_000 / 0.85, 0);
    expect(r.budgetWithBufferRupiah).toBeCloseTo(137_500, 0);
    // 10 litres of petrol ≈ 23.1 kg CO2
    expect(r.co2Kg).toBeCloseTo(23.1, 1);
    expect(r.rangePerTankKm).toBeNull();
    expect(r.refuelsNeeded).toBeNull();
  });

  it("diesel burns more CO2 per litre than petrol", () => {
    const petrol = calculateTrip(valid);
    const diesel = calculateTrip({ ...valid, fuelKind: "diesel" });
    expect(petrol.ok && diesel.ok).toBe(true);
    if (petrol.ok && diesel.ok) {
      expect(diesel.result.co2Kg).toBeGreaterThan(petrol.result.co2Kg);
      expect(diesel.result.co2Kg).toBeCloseTo(26.8, 1);
    }
  });

  it("tank capacity yields full-tank range and en-route refuels", () => {
    const result = calculateTrip({ ...valid, tankCapacityLitres: 4 });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.result.rangePerTankKm).toBe(40);
    // 10 litres needed, 4-litre tank, starts full: 2 en-route refuels.
    expect(result.result.refuelsNeeded).toBe(2);

    const shortTrip = calculateTrip({
      ...valid,
      distanceKm: 30,
      tankCapacityLitres: 4,
    });
    expect(shortTrip.ok).toBe(true);
    if (shortTrip.ok) expect(shortTrip.result.refuelsNeeded).toBe(0);
  });

  it("rejects an invalid tank capacity when one is given", () => {
    for (const tankCapacityLitres of [0, -1, 501, Number.NaN]) {
      const result = calculateTrip({ ...valid, tankCapacityLitres });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.errors).toContain("tank");
    }
    const absent = calculateTrip({ ...valid, tankCapacityLitres: null });
    expect(absent.ok).toBe(true);
  });

  it("converts km/litre ⇄ litres/100km and rejects garbage", () => {
    expect(kmPerLitreToLitresPer100Km(40)).toBe(2.5);
    expect(litresPer100KmToKmPerLitre(2.5)).toBe(40);
    expect(Number.isNaN(kmPerLitreToLitresPer100Km(0))).toBe(true);
    expect(Number.isNaN(litresPer100KmToKmPerLitre(Number.NaN))).toBe(true);
  });

  it("compares product costs for the same fuel litres", () => {
    const rows = compareProductCosts(
      [
        { product: "PERTAMAX", pricePerLitre: 12_500 },
        { product: "PERTALITE", pricePerLitre: 10_000 },
        { product: "BIOSOLAR", pricePerLitre: null },
      ],
      10,
      "PERTAMAX"
    );
    expect(rows.map((r) => r.product)).toEqual(["PERTALITE", "PERTAMAX"]);
    expect(rows[0].costRupiah).toBe(100_000);
    expect(rows[0].deltaVsSelectedRupiah).toBe(-25_000);
    expect(rows[1].deltaVsSelectedRupiah).toBe(0);
    expect(compareProductCosts([], 10, "PERTAMAX")).toEqual([]);
  });

  it("classifies diesel product lines for the CO2 factor", () => {
    expect(fuelKindForProduct("PERTAMINA DEX")).toBe("diesel");
    expect(fuelKindForProduct("BIOSOLAR")).toBe("diesel");
    expect(fuelKindForProduct("PERTAMAX")).toBe("petrol");
  });

  it("parseTripNumber handles commas, blanks, and garbage", () => {
    expect(parseTripNumber("12,5")).toBe(12.5);
    expect(parseTripNumber(" 100 ")).toBe(100);
    expect(Number.isNaN(parseTripNumber(""))).toBe(true);
    expect(Number.isNaN(parseTripNumber("abc"))).toBe(true);
  });

  it("parseTripNumber understands Indonesian thousand separators", () => {
    // id-ID: dot = thousands, comma = decimal.
    expect(parseTripNumber("1.000")).toBe(1000);
    expect(parseTripNumber("10.000")).toBe(10_000);
    expect(parseTripNumber("1.000,5")).toBe(1000.5);
    expect(parseTripNumber("12.500")).toBe(12_500);
    expect(parseTripNumber("1.234.567")).toBe(1_234_567);
    // Plain style still works.
    expect(parseTripNumber("4.2")).toBe(4.2);
    expect(parseTripNumber("0.500")).toBe(0.5);
    expect(parseTripNumber("1,000.5")).toBe(1000.5);
    expect(parseTripNumber("100.5")).toBe(100.5);
    expect(parseTripNumber("55,5")).toBe(55.5);
  });

  it("starting fuel reduces en-route refuels vs a full tank", () => {
    // valid: 100 km at 10 km/l = 10 l needed, 4 l tank.
    const full = calculateTrip({ ...valid, tankCapacityLitres: 4 });
    expect(full.ok && full.result.refuelsNeeded).toBe(2);

    // Starting with only 1 l on board needs one more stop than full.
    const low = calculateTrip({
      ...valid,
      tankCapacityLitres: 4,
      startingFuelLitres: 1,
    });
    expect(low.ok && low.result.refuelsNeeded).toBe(3);

    // Starting fuel beyond tank capacity is rejected.
    const over = calculateTrip({
      ...valid,
      tankCapacityLitres: 4,
      startingFuelLitres: 5,
    });
    expect(over.ok).toBe(false);
    if (!over.ok) expect(over.errors).toContain("startFuel");

    const absent = calculateTrip({
      ...valid,
      tankCapacityLitres: 4,
      startingFuelLitres: null,
    });
    expect(absent.ok && absent.result.refuelsNeeded).toBe(2);
  });
});
