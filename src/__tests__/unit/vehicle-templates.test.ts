import { describe, it, expect } from "vitest";
import {
  VEHICLE_CATEGORIES,
  VEHICLE_POPULARITY,
  VEHICLE_TEMPLATES,
  filterVehicleTemplates,
  getVehicleTemplateById,
  listVehicleBrands,
  searchVehicleTemplates,
  templateLitresPer100Km,
  templatesByBrand,
} from "@/features/trip/vehicle-templates";

describe("vehicle templates (motorcycle & car library)", () => {
  it("is sorted A–Z by brand then model with unique ids", () => {
    const keys = VEHICLE_TEMPLATES.map((t) => `${t.brand}|${t.model}`);
    const sorted = [...keys].sort((a, b) => {
      const [brandA, modelA] = a.split("|");
      const [brandB, modelB] = b.split("|");
      return (
        brandA.localeCompare(brandB, "id") ||
        modelA.localeCompare(modelB, "id", { numeric: true })
      );
    });
    expect(keys).toEqual(sorted);
    expect(new Set(VEHICLE_TEMPLATES.map((t) => t.id)).size).toBe(
      VEHICLE_TEMPLATES.length
    );
  });

  it("every row has sane cc, consumption band, and enums", () => {
    for (const tpl of VEHICLE_TEMPLATES) {
      expect(tpl.displacementCc, tpl.id).toBeGreaterThan(0);
      expect(tpl.displacementCc, tpl.id).toBeLessThanOrEqual(3000);
      expect(tpl.kmPerLitreLow, tpl.id).toBeLessThanOrEqual(tpl.kmPerLitre);
      expect(tpl.kmPerLitre, tpl.id).toBeLessThanOrEqual(tpl.kmPerLitreHigh);
      expect(tpl.kmPerLitreHigh, tpl.id).toBeLessThanOrEqual(100);
      expect(VEHICLE_CATEGORIES).toContain(tpl.category);
      expect(VEHICLE_POPULARITY).toContain(tpl.popularity);
      if (tpl.tankLitres !== null) {
        expect(tpl.tankLitres).toBeGreaterThan(0);
        // Motorcycles stay under ~24 l; cars go up to ~80 l (Fortuner).
        expect(tpl.tankLitres).toBeLessThanOrEqual(90);
      }
    }
  });

  it("covers the common Indonesian fleet plus uncommon and rare bikes", () => {
    expect(VEHICLE_TEMPLATES.length).toBeGreaterThanOrEqual(120);
    const brands = listVehicleBrands();
    for (const brand of ["Honda", "Yamaha", "Suzuki", "Kawasaki"]) {
      expect(brands).toContain(brand);
    }
    expect(brands.length).toBeGreaterThanOrEqual(20);
    const popularities = new Set(VEHICLE_TEMPLATES.map((t) => t.popularity));
    expect(popularities).toEqual(new Set(["common", "uncommon", "rare"]));
  });

  it("has the researched flagship figures right", () => {
    const beat = VEHICLE_TEMPLATES.find(
      (t) => t.brand === "Honda" && t.model === "BeAT"
    );
    expect(beat?.displacementCc).toBe(109.5);
    expect(beat?.kmPerLitre).toBe(57);
    expect(beat?.tankLitres).toBe(4.2);

    const nmax = VEHICLE_TEMPLATES.find(
      (t) => t.brand === "Yamaha" && t.model === "NMAX 155"
    );
    expect(nmax?.displacementCc).toBe(155);
    expect(nmax?.kmPerLitre).toBe(41);

    const vario160 = VEHICLE_TEMPLATES.find(
      (t) => t.brand === "Honda" && t.model === "Vario 160"
    );
    expect(vario160?.displacementCc).toBe(156.9);
    expect(vario160?.kmPerLitre).toBe(44);
  });

  it("searches brand/model space-insensitively", () => {
    expect(searchVehicleTemplates("beat").some((t) => t.model === "BeAT")).toBe(
      true
    );
    expect(
      searchVehicleTemplates("vario160").some((t) => t.model === "Vario 160")
    ).toBe(true);
    expect(
      searchVehicleTemplates("honda vario").some((t) => t.model === "Vario 125")
    ).toBe(true);
    expect(searchVehicleTemplates("")).toHaveLength(VEHICLE_TEMPLATES.length);
    expect(searchVehicleTemplates("zzzznope")).toEqual([]);
  });

  it("filters by category and popularity", () => {
    const matics = filterVehicleTemplates({ category: "matic" });
    expect(matics.length).toBeGreaterThan(10);
    expect(matics.every((t) => t.category === "matic")).toBe(true);
    const rare = filterVehicleTemplates({ popularity: "rare" });
    expect(rare.every((t) => t.popularity === "rare")).toBe(true);
  });

  it("groups by brand and round-trips ids", () => {
    const honda = templatesByBrand("Honda");
    expect(honda.length).toBeGreaterThanOrEqual(15);
    expect(honda.every((t) => t.brand === "Honda")).toBe(true);
    const first = VEHICLE_TEMPLATES[0];
    expect(getVehicleTemplateById(first.id)?.id).toBe(first.id);
    expect(getVehicleTemplateById("no-such-id")).toBeNull();
  });

  it("includes common Indonesian cars", () => {
    const cars = filterVehicleTemplates({ category: "car" });
    expect(cars.length).toBeGreaterThanOrEqual(15);
    expect(cars.every((t) => t.category === "car")).toBe(true);
    expect(cars.some((t) => t.model === "Avanza")).toBe(true);
    expect(cars.some((t) => t.model === "Brio")).toBe(true);
  });

  it("litres/100km is the inverse of km/litre", () => {
    const beat = VEHICLE_TEMPLATES.find(
      (t) => t.brand === "Honda" && t.model === "BeAT"
    );
    expect(beat).toBeDefined();
    if (beat) {
      expect(templateLitresPer100Km(beat)).toBeCloseTo(100 / 57, 5);
    }
  });
});
