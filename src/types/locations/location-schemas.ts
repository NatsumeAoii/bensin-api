/**
 * Runtime schemas for the /lokasi/ static feed.
 *
 * The location feed is generated outside the v1 price pipeline. These schemas
 * are the boundary: malformed location data must fail as a typed API error
 * rather than producing undefined rows in a list or sheet.
 *
 * Every wire type in `./location` is derived from these schemas with
 * `z.infer` (TY-01). Objects are loose (`z.looseObject`) for the same
 * forward-compatibility reason as the price schemas: unknown keys are
 * stripped, never rejected (TY-03 decision, shared with `./schemas`).
 *
 * Freshness (TY-04/TY-06): each payload may carry `generated_at`,
 * `synced_at`, and `status` from the shared `locationFreshnessShape` below.
 * The fields are optional because committed snapshots predate them; the
 * pipeline (`pipeline/locations.py`) emits them on every refresh.
 */
import { z } from "../zod";
import { isoDateTimeSchema, supportedVersionSchema } from "../fuels/schemas";

const addressSchema = z.string().nullable();
const nonNegativeInt = z.int().min(0);

/** Shared per-payload freshness metadata (TY-04/TY-06). */
export const locationFreshnessShape = {
  generated_at: isoDateTimeSchema.optional(),
  synced_at: isoDateTimeSchema.optional(),
  status: z.string().optional(),
};

export const locationFreshnessSchema = z.looseObject(locationFreshnessShape);

export const locationFamilySchema = z.enum(["spbu", "lpg", "ev", "bright"]);

export const locationCatalogSectionSchema = z.looseObject({
  id: z.string(),
  label: z.string(),
  kind: z.string(),
  total: nonNegativeInt,
  unit: z.string(),
});

export const locationFamilyMetaSchema = z.looseObject({
  id: locationFamilySchema,
  label: z.string(),
  total: nonNegativeInt,
  unit: z.string(),
  partition: z.enum(["city", "province"]),
  provinces: nonNegativeInt.optional(),
  cities: z.boolean().optional(),
  address_count: nonNegativeInt.optional(),
  ...locationFreshnessShape,
});

export const locationCatalogSchema = z.looseObject({
  version: supportedVersionSchema,
  ...locationFreshnessShape,
  sections: z.array(locationCatalogSectionSchema),
  families: z.array(locationFamilyMetaSchema),
});

export const locationValidationCheckSchema = z.looseObject({
  name: z.string(),
  expected: nonNegativeInt,
  actual: nonNegativeInt,
  excluded: nonNegativeInt.optional(),
  note: z.string().optional(),
  ok: z.boolean(),
});

export const locationSummarySchema = z.looseObject({
  ...locationFreshnessShape,
  prices: z.looseObject({
    provinces: nonNegativeInt,
    products: nonNegativeInt,
    source_status: z.string(),
    pertamina_updated_at: isoDateTimeSchema.nullable(),
    synced_at: isoDateTimeSchema,
    history_provinces: nonNegativeInt,
    history_points: nonNegativeInt,
  }),
  totals: z.looseObject({
    spbu: nonNegativeInt,
    lpg: nonNegativeInt,
    ev: nonNegativeInt,
    bright: nonNegativeInt,
    outlets: nonNegativeInt,
  }),
  ev: z.looseObject({
    spklu: nonNegativeInt,
    spbklu: nonNegativeInt,
    provinces: nonNegativeInt,
  }),
  provinces: z.looseObject({
    spbu: nonNegativeInt,
    lpg: nonNegativeInt,
    ev: nonNegativeInt,
  }),
  cities: z.looseObject({
    bright: nonNegativeInt,
  }),
  /** Per-family refresh metadata (TY-06), emitted by the location pipeline. */
  families: z
    .partialRecord(locationFamilySchema, locationFreshnessSchema)
    .optional(),
  validation: z.looseObject({
    source: z.string(),
    checks: z.array(locationValidationCheckSchema),
    all_ok: z.boolean(),
  }),
  excluded: z.record(z.string(), z.record(z.string(), nonNegativeInt)),
});

export const spbuCityIndexEntrySchema = z.looseObject({
  name: z.string(),
  count: nonNegativeInt,
  address_count: nonNegativeInt.optional(),
});

export const spbuProvinceIndexEntrySchema = z.looseObject({
  name: z.string(),
  province_slug: z.string(),
  count: nonNegativeInt,
  address_count: nonNegativeInt.optional(),
  cities: z.record(z.string(), spbuCityIndexEntrySchema),
});

export const spbuIndexSchema = z.looseObject({
  family: z.literal("spbu"),
  ...locationFreshnessShape,
  total: nonNegativeInt,
  province_count: nonNegativeInt,
  provinces: z.record(z.string(), spbuProvinceIndexEntrySchema),
});

export const lpgProvinceIndexEntrySchema = z.looseObject({
  name: z.string(),
  province_slug: z.string(),
  count: nonNegativeInt,
  agent_count: nonNegativeInt,
  outlet_count: nonNegativeInt,
  address_count: nonNegativeInt.optional(),
});

export const lpgIndexSchema = z.looseObject({
  family: z.literal("lpg"),
  ...locationFreshnessShape,
  total: nonNegativeInt,
  province_count: nonNegativeInt,
  provinces: z.record(z.string(), lpgProvinceIndexEntrySchema),
});

export const evProvinceIndexEntrySchema = z.looseObject({
  name: z.string(),
  province_slug: z.string(),
  count: nonNegativeInt,
  spklu_count: nonNegativeInt,
  spbklu_count: nonNegativeInt,
  address_count: nonNegativeInt.optional(),
});

export const evIndexSchema = z.looseObject({
  family: z.literal("ev"),
  ...locationFreshnessShape,
  total: nonNegativeInt,
  spklu_total: nonNegativeInt,
  spbklu_total: nonNegativeInt,
  province_count: nonNegativeInt,
  provinces: z.record(z.string(), evProvinceIndexEntrySchema),
});

export const brightCityIndexEntrySchema = z.looseObject({
  name: z.string(),
  city_slug: z.string(),
  count: nonNegativeInt,
  stores: nonNegativeInt,
  cafes: nonNegativeInt,
  address_count: nonNegativeInt.optional(),
});

export const brightIndexSchema = z.looseObject({
  family: z.literal("bright"),
  ...locationFreshnessShape,
  total: nonNegativeInt,
  city_count: nonNegativeInt,
  cities: z.record(z.string(), brightCityIndexEntrySchema),
});

export const spbuOutletSchema = z.looseObject({
  id: z.string(),
  address: addressSchema,
});

export const spbuCityResponseSchema = z.looseObject({
  family: z.literal("spbu"),
  ...locationFreshnessShape,
  province: z.string(),
  province_slug: z.string(),
  city: z.string(),
  city_slug: z.string(),
  count: nonNegativeInt,
  outlets: z.array(spbuOutletSchema),
});

export const lpgLocationSchema = z.looseObject({
  id: z.string(),
  name: z.string(),
  type: z.string(),
  city: z.string(),
  address: addressSchema,
});

export const lpgProvinceResponseSchema = z.looseObject({
  family: z.literal("lpg"),
  ...locationFreshnessShape,
  province: z.string(),
  province_slug: z.string(),
  count: nonNegativeInt,
  agent_count: nonNegativeInt,
  outlet_count: nonNegativeInt,
  locations: z.array(lpgLocationSchema),
});

export const evOutletSchema = z.looseObject({
  id: z.string(),
  city: z.string(),
  address: addressSchema,
  spklu: z.boolean(),
  spbklu: z.boolean(),
  spklu_brand: z.string().nullable(),
  spbklu_brand: z.string().nullable(),
});

export const evProvinceResponseSchema = z.looseObject({
  family: z.literal("ev"),
  ...locationFreshnessShape,
  province: z.string(),
  province_slug: z.string(),
  count: nonNegativeInt,
  spklu_count: nonNegativeInt,
  spbklu_count: nonNegativeInt,
  outlets: z.array(evOutletSchema),
});

export const brightOutletSchema = z.looseObject({
  id: z.int(),
  kind: z.enum(["store", "cafe"]),
  name: z.string(),
  city: z.string(),
  address: addressSchema,
});

export const brightCityResponseSchema = z.looseObject({
  family: z.literal("bright"),
  ...locationFreshnessShape,
  city: z.string(),
  city_slug: z.string(),
  count: nonNegativeInt,
  stores: nonNegativeInt,
  cafes: nonNegativeInt,
  outlets: z.array(brightOutletSchema),
});

export type LocationFamilyName = z.infer<typeof locationFamilySchema>;

export function locationIndexSchemaFor(
  family: LocationFamilyName
):
  | typeof spbuIndexSchema
  | typeof lpgIndexSchema
  | typeof evIndexSchema
  | typeof brightIndexSchema {
  switch (family) {
    case "spbu":
      return spbuIndexSchema;
    case "lpg":
      return lpgIndexSchema;
    case "ev":
      return evIndexSchema;
    case "bright":
      return brightIndexSchema;
  }
}
