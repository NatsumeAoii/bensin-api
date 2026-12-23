import { slugify } from "@/utils/slug";
import type { VehicleRow, VehicleTemplate, VehicleCategory } from "./vehicles/types";
import { MOTORCYCLE_ROWS } from "./vehicles/motorcycles";
import { CAR_ROWS } from "./vehicles/cars";

export type { VehicleTemplate, VehicleCategory, VehicleSourceBasis } from "./vehicles/types";
export { VEHICLE_CATEGORIES } from "./vehicles/types";

/**
 * Vehicle templates for the trip calculator (motorcycles and cars), sorted A?Z
 * by brand then model.
 *
 * `kmPerLitre` is a *typical real-world* mixed-use figure, deliberately NOT the
 * best brochure/lab number. `source` records what the band is based on:
 * manufacturer lab figures, Indonesian press road tests (full-to-full runs),
 * or gathered owner reports for long-discontinued models. Real consumption
 * still varies with load, traffic, tyres, and driving style ? the picker is a
 * starting point the user can overwrite.
 *
 * Data lives in `./vehicles/motorcycles.ts` and `./vehicles/cars.ts` (compact
 * row format; see `./vehicles/types.ts`). Only models with a defensible
 * real-world figure are included.
 */

function templateFromRow(row: VehicleRow, id: string): VehicleTemplate {
  const [brand, model, cc, typical, low, high, category, tank, source] = row;
  return {
    id,
    brand,
    model,
    label: `${brand} ${model}`,
    displacementCc: cc,
    kmPerLitre: typical,
    kmPerLitreLow: low,
    kmPerLitreHigh: high,
    category,
    tankLitres: tank,
    source,
  };
}

const ALL_ROWS: VehicleRow[] = [...MOTORCYCLE_ROWS, ...CAR_ROWS];

const usedIds = new Map<string, number>();
const allTemplates: VehicleTemplate[] = ALL_ROWS.map((row) => {
  const base = `${slugify(row[0])}-${slugify(row[1])}-${Math.round(row[2])}`;
  const seen = usedIds.get(base) ?? 0;
  usedIds.set(base, seen + 1);
  const id = seen === 0 ? base : `${base}-${seen + 1}`;
  return templateFromRow(row, id);
});

allTemplates.sort(
  (a, b) =>
    a.brand.localeCompare(b.brand, "id") ||
    a.model.localeCompare(b.model, "id", { numeric: true })
);

/** Every template, A?Z by brand then model. */
export const VEHICLE_TEMPLATES: readonly VehicleTemplate[] = allTemplates;

const byId = new Map(allTemplates.map((t) => [t.id, t] as const));

export function getVehicleTemplateById(id: string): VehicleTemplate | null {
  return byId.get(id) ?? null;
}

/** Brand names present in the library, A?Z. */
export function listVehicleBrands(): string[] {
  return [...new Set(allTemplates.map((t) => t.brand))].sort((a, b) =>
    a.localeCompare(b, "id")
  );
}

export function templatesByBrand(brand: string): VehicleTemplate[] {
  return allTemplates.filter((t) => t.brand === brand);
}

function normalizeForSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Free-text template search: matches brand, model, or "brand model",
 * space-insensitively ("hondabeat", "beat honda", "vario 160" all hit).
 * Blank query returns the full A?Z list (optionally truncated).
 */
export function searchVehicleTemplates(
  query: string,
  limit?: number
): VehicleTemplate[] {
  const q = normalizeForSearch(query);
  const compactQuery = q.replace(/ /g, "");
  const hits =
    q === ""
      ? allTemplates
      : allTemplates.filter((t) => {
          const haystack = normalizeForSearch(t.label);
          return (
            haystack.includes(q) ||
            haystack.replace(/ /g, "").includes(compactQuery)
          );
        });
  return limit === undefined ? [...hits] : hits.slice(0, Math.max(0, limit));
}

export interface VehicleTemplateFilter {
  query?: string;
  category?: VehicleCategory | "all";
}

export function filterVehicleTemplates(
  filter: VehicleTemplateFilter = {}
): VehicleTemplate[] {
  let hits = searchVehicleTemplates(filter.query ?? "");
  if (filter.category && filter.category !== "all") {
    hits = hits.filter((t) => t.category === filter.category);
  }
  return hits;
}

/** Consumption the other way round: 45 km/litre -> 2.22 litres/100 km. */
export function templateLitresPer100Km(template: VehicleTemplate): number {
  return 100 / template.kmPerLitre;
}
