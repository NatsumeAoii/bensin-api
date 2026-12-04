/**
 * Runtime schemas for the /lokasi/ static feed.
 *
 * The location feed is generated outside the v1 price pipeline. These schemas
 * are the boundary: malformed location data must fail as a typed API error
 * rather than producing undefined rows in a list or sheet.
 */
import { z } from "./zod";
import type {
  BrightCityResponse,
  BrightIndexResponse,
  EvIndexResponse,
  EvProvinceResponse,
  LocationCatalogResponse,
  LocationFamily,
  LocationSummaryResponse,
  LpgIndexResponse,
  LpgProvinceResponse,
  SpbuCityResponse,
  SpbuIndexResponse,
} from "./location";

const addressSchema = z.string().nullable();

export const locationCatalogSchema: z.ZodType<LocationCatalogResponse> =
  z.object({
    version: z.string(),
    sections: z.array(
      z.object({
        id: z.string(),
        label: z.string(),
        kind: z.string(),
        total: z.number(),
        unit: z.string(),
      })
    ),
    families: z.array(
      z.object({
        id: z.enum(["spbu", "lpg", "ev", "bright"]),
        label: z.string(),
        total: z.number(),
        unit: z.string(),
        partition: z.enum(["city", "province"]),
        provinces: z.number().optional(),
        cities: z.boolean().optional(),
      })
    ),
  });

export const locationSummarySchema: z.ZodType<LocationSummaryResponse> =
  z.object({
    prices: z.object({
      provinces: z.number(),
      products: z.number(),
      source_status: z.string(),
      pertamina_updated_at: z.string().nullable(),
      synced_at: z.string(),
      history_provinces: z.number(),
      history_points: z.number(),
    }),
    totals: z.object({
      spbu: z.number(),
      lpg: z.number(),
      ev: z.number(),
      bright: z.number(),
      outlets: z.number(),
    }),
    ev: z.object({
      spklu: z.number(),
      spbklu: z.number(),
      provinces: z.number(),
    }),
    provinces: z.object({
      spbu: z.number(),
      lpg: z.number(),
      ev: z.number(),
    }),
    cities: z.object({
      bright: z.number(),
    }),
    validation: z.object({
      source: z.string(),
      checks: z.array(
        z.object({
          name: z.string(),
          expected: z.number(),
          actual: z.number(),
          excluded: z.number().optional(),
          note: z.string().optional(),
          ok: z.boolean(),
        })
      ),
      all_ok: z.boolean(),
    }),
    excluded: z.record(z.string(), z.record(z.string(), z.number())),
  });

export const spbuIndexSchema: z.ZodType<SpbuIndexResponse> = z.object({
  family: z.literal("spbu"),
  total: z.number(),
  province_count: z.number(),
  provinces: z.record(
    z.string(),
    z.object({
      name: z.string(),
      province_slug: z.string(),
      count: z.number(),
      cities: z.record(
        z.string(),
        z.object({
          name: z.string(),
          count: z.number(),
        })
      ),
    })
  ),
});

export const lpgIndexSchema: z.ZodType<LpgIndexResponse> = z.object({
  family: z.literal("lpg"),
  total: z.number(),
  province_count: z.number(),
  provinces: z.record(
    z.string(),
    z.object({
      name: z.string(),
      province_slug: z.string(),
      count: z.number(),
      agent_count: z.number(),
      outlet_count: z.number(),
    })
  ),
});

export const evIndexSchema: z.ZodType<EvIndexResponse> = z.object({
  family: z.literal("ev"),
  total: z.number(),
  spklu_total: z.number(),
  spbklu_total: z.number(),
  province_count: z.number(),
  provinces: z.record(
    z.string(),
    z.object({
      name: z.string(),
      province_slug: z.string(),
      count: z.number(),
      spklu_count: z.number(),
      spbklu_count: z.number(),
    })
  ),
});

export const brightIndexSchema: z.ZodType<BrightIndexResponse> = z.object({
  family: z.literal("bright"),
  total: z.number(),
  city_count: z.number(),
  cities: z.record(
    z.string(),
    z.object({
      name: z.string(),
      city_slug: z.string(),
      count: z.number(),
      stores: z.number(),
      cafes: z.number(),
    })
  ),
});

export const spbuCityResponseSchema: z.ZodType<SpbuCityResponse> = z.object({
  family: z.literal("spbu"),
  province: z.string(),
  province_slug: z.string(),
  city: z.string(),
  city_slug: z.string(),
  count: z.number(),
  outlets: z.array(
    z.object({
      id: z.string(),
      address: addressSchema,
    })
  ),
});

export const lpgProvinceResponseSchema: z.ZodType<LpgProvinceResponse> =
  z.object({
    family: z.literal("lpg"),
    province: z.string(),
    province_slug: z.string(),
    count: z.number(),
    agent_count: z.number(),
    outlet_count: z.number(),
    locations: z.array(
      z.object({
        id: z.string(),
        name: z.string(),
        type: z.string(),
        city: z.string(),
        address: addressSchema,
      })
    ),
  });

export const evProvinceResponseSchema: z.ZodType<EvProvinceResponse> = z.object(
  {
    family: z.literal("ev"),
    province: z.string(),
    province_slug: z.string(),
    count: z.number(),
    spklu_count: z.number(),
    spbklu_count: z.number(),
    outlets: z.array(
      z.object({
        id: z.string(),
        city: z.string(),
        address: addressSchema,
        spklu: z.boolean(),
        spbklu: z.boolean(),
        spklu_brand: z.string().nullable(),
        spbklu_brand: z.string().nullable(),
      })
    ),
  }
);

export const brightCityResponseSchema: z.ZodType<BrightCityResponse> = z.object(
  {
    family: z.literal("bright"),
    city: z.string(),
    city_slug: z.string(),
    count: z.number(),
    stores: z.number(),
    cafes: z.number(),
    outlets: z.array(
      z.object({
        id: z.number(),
        kind: z.enum(["store", "cafe"]),
        name: z.string(),
        city: z.string(),
        address: addressSchema,
      })
    ),
  }
);

export function locationIndexSchemaFor(
  family: LocationFamily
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
