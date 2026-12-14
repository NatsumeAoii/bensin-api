import { describe, it, expect } from "vitest";
import {
  INDONESIA_CITIES,
  citiesByProvince,
  getCityById,
  matchCityInText,
  searchCities,
} from "@/features/trip/indonesia-cities";
import {
  applyRoutedDistance,
  estimateRoute,
  haversineKm,
  pointFromCity,
  splitDuration,
  type GeoPoint,
} from "@/features/trip/route-estimate";
import { resolveTripPoint } from "@/features/trip/trip-points";
import { REGION_MAP } from "@/utils/regions";

function city(name: string) {
  const found = INDONESIA_CITIES.find((c) => c.name === name);
  if (!found) throw new Error(`missing city ${name}`);
  return found;
}

function point(name: string): GeoPoint {
  return pointFromCity(city(name), name);
}

describe("indonesia cities dataset", () => {
  it("covers every province in REGION_MAP with sane coordinates", () => {
    const slugs = Object.values(REGION_MAP).flatMap((r) => r.slugs);
    for (const slug of slugs) {
      expect(citiesByProvince(slug).length, slug).toBeGreaterThanOrEqual(1);
    }
  });

  it("has 200+ cities, unique ids, Indonesian bounding box", () => {
    expect(INDONESIA_CITIES.length).toBeGreaterThanOrEqual(200);
    expect(new Set(INDONESIA_CITIES.map((c) => c.id)).size).toBe(
      INDONESIA_CITIES.length
    );
    for (const c of INDONESIA_CITIES) {
      expect(c.lat, c.id).toBeGreaterThanOrEqual(-11);
      expect(c.lat, c.id).toBeLessThanOrEqual(6);
      expect(c.lng, c.id).toBeGreaterThanOrEqual(95);
      expect(c.lng, c.id).toBeLessThanOrEqual(141);
    }
  });

  it("searches and matches cities inside free address text", () => {
    expect(searchCities("bandung")[0].name).toBe("Bandung");
    expect(searchCities("jogja")[0].name).toBe("Yogyakarta");
    expect(
      matchCityInText("Jl. Asia Afrika No. 8, Bandung, Jawa Barat")?.name
    ).toBe("Bandung");
    expect(matchCityInText("Jl. Malioboro, Yogyakarta")?.name).toBe(
      "Yogyakarta"
    );
    // Three-letter city names still resolve as whole words.
    expect(matchCityInText("Soe, Timor Tengah Selatan")?.name).toBe("Soe");
    expect(matchCityInText("tempat yang tidak dikenal sama sekali")).toBeNull();
    expect(getCityById(city("Jakarta").id)?.name).toBe("Jakarta");
  });
});

describe("route estimation", () => {
  it("haversine: Jakarta–Bandung straight line is roughly 115 km", () => {
    const km = haversineKm(point("Jakarta"), point("Bandung"));
    expect(km).toBeGreaterThan(100);
    expect(km).toBeLessThan(135);
  });

  it("haversine round-trip is symmetric and zero for same point", () => {
    const a = point("Surabaya");
    const b = point("Malang");
    expect(haversineKm(a, b)).toBeCloseTo(haversineKm(b, a), 6);
    expect(haversineKm(a, a)).toBe(0);
    expect(haversineKm({ lat: Number.NaN, lng: 0, label: "x" }, b)).toBeNaN();
  });

  it("band is ordered low ≤ typical ≤ high and grows with distance", () => {
    const short = estimateRoute(point("Jakarta"), point("Bogor"));
    const long = estimateRoute(point("Jakarta"), point("Surabaya"));
    expect(short && long).toBeTruthy();
    if (!short || !long) return;
    for (const est of [short, long]) {
      expect(est.roadKmLow).toBeLessThanOrEqual(est.roadKmTypical);
      expect(est.roadKmTypical).toBeLessThanOrEqual(est.roadKmHigh);
      expect(est.durationHoursLow).toBeLessThanOrEqual(
        est.durationHoursTypical
      );
      expect(est.durationHoursTypical).toBeLessThanOrEqual(
        est.durationHoursHigh
      );
    }
    expect(long.roadKmTypical).toBeGreaterThan(short.roadKmTypical * 3);
    // Jakarta–Surabaya road is roughly 780 km door to door.
    expect(long.roadKmTypical).toBeGreaterThan(700);
    expect(long.roadKmTypical).toBeLessThan(900);
  });

  it("flags same-city trips and likely sea crossings", () => {
    const same = estimateRoute(point("Bandung"), point("Bandung"));
    expect(same?.samePoint).toBe(true);

    const sea = estimateRoute(point("Jakarta"), point("Denpasar"));
    expect(sea?.involvesSeaLikely).toBe(true);

    const sameIsland = estimateRoute(point("Jakarta"), point("Semarang"));
    expect(sameIsland?.involvesSeaLikely).toBe(false);
  });

  it("returns null for invalid coordinates", () => {
    expect(
      estimateRoute({ lat: 999, lng: 0, label: "x" }, point("Bogor"))
    ).toBeNull();
  });

  it("applyRoutedDistance centres the band on the routed km", () => {
    const base = estimateRoute(point("Jakarta"), point("Bandung"));
    expect(base).toBeTruthy();
    if (!base) return;
    const routed = applyRoutedDistance(base, 150, 3 * 3600);
    expect(routed.source).toBe("routed");
    expect(routed.roadKmTypical).toBe(150);
    expect(routed.roadKmLow).toBeCloseTo(142.5, 5);
    expect(routed.durationHoursTypical).toBeCloseTo(3, 5);
    expect(applyRoutedDistance(base, -5)).toBe(base);
  });

  it("splitDuration splits hours and minutes", () => {
    expect(splitDuration(2.5)).toEqual({ hours: 2, minutes: 30 });
    expect(splitDuration(0.5)).toEqual({ hours: 0, minutes: 30 });
    expect(splitDuration(Number.NaN)).toEqual({ hours: 0, minutes: 0 });
  });

  it("resolveTripPoint prefers an explicit address point over city text", () => {
    const resolved = resolveTripPoint(
      { text: "Bandung", lat: "-6.9", lng: "107.6", label: "Jl. Asia Afrika" },
      (slug) => slug
    );
    expect(resolved?.label).toBe("Jl. Asia Afrika");
    expect(resolved?.city).toBeNull();

    const byCity = resolveTripPoint(
      { text: "Jl. Merdeka, Bandung", lat: "", lng: "", label: "" },
      (slug) => slug
    );
    expect(byCity?.city?.name).toBe("Bandung");

    expect(
      resolveTripPoint(
        { text: "entah di mana", lat: "", lng: "", label: "" },
        (slug) => slug
      )
    ).toBeNull();
  });
});
