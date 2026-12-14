import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import {
  calculateTrip,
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

  it("parseTripNumber handles commas, blanks, and garbage", () => {
    expect(parseTripNumber("12,5")).toBe(12.5);
    expect(parseTripNumber(" 100 ")).toBe(100);
    expect(Number.isNaN(parseTripNumber(""))).toBe(true);
    expect(Number.isNaN(parseTripNumber("abc"))).toBe(true);
  });
});
