/**
 * Runtime validation schemas for the Pertamindex JSON responses.
 *
 * These schemas are the single source of truth for the wire types: every
 * interface in `./api.ts` is derived with `z.infer`, so removing a field here
 * breaks `tsc` instead of drifting silently at runtime (TY-01).
 *
 * Decisions (TY-03):
 * - Objects are loose (`z.looseObject`): unknown keys are stripped, never
 *   rejected. A future pipeline field must not break older dashboards; the
 *   generator side (`pipeline/schemas.py`) stays `extra="forbid"` so the
 *   emitted tree itself remains exact.
 * - Prices are safe integers. `price_rupiah: 0` is never emitted: the
 *   pipeline maps an upstream 0/empty/null to `unavailable` with a null
 *   price (`parse_price` in `pipeline/fetch_normalize.py`). Cross-field
 *   rules: `available` requires a positive price, `unavailable` requires a
 *   null price, `unknown` allows null or a positive price.
 * - `version` fields accept only the supported major (`v1`); an unknown
 *   future major is a validation error, not silently trusted data (TY-02).
 *
 * `z.toJSONSchema` (used by `scripts/generate-api-schema.ts`) cannot express
 * the cross-field `superRefine` rules or the version-major refine; the
 * generator re-adds the availability rule to the published Product schema
 * as JSON Schema `allOf`, and version is documented as a literal there.
 */
import { z } from "../zod";
import { PRODUCT_ORDER } from "./products";

/** Maximum emitted fuel price in IDR, mirroring `pipeline/schemas.py`. */
export const MAX_PRICE_RUPIAH = 10_000_000;

export const isoDateTimeSchema = z.iso.datetime({ offset: true });

const optionalIsoDateTime = isoDateTimeSchema.optional();
const nullableIsoDateTime = isoDateTimeSchema.nullable().optional();

/** Fields describing where a price snapshot came from (TY-05). */
const sourceMetaShape = {
  generated_at: optionalIsoDateTime,
  source_status: z.enum(["fresh", "fallback"]).optional(),
  source_snapshot_at: nullableIsoDateTime,
  source_fetched_at: nullableIsoDateTime,
  source_hash: z.string().nullable().optional(),
};

export const supportedVersionSchema = z.string().refine(
  (value) => {
    const major = /^v?(\d+)/i.exec(value.trim());
    return major !== null && Number(major[1]) === 1;
  },
  { message: "Unsupported API version (this client supports v1)" }
);

const nonNegativeInt = z.int().min(0);
const priceRupiahSchema = z.int().min(0).max(MAX_PRICE_RUPIAH);

export const availabilitySchema = z.enum([
  "available",
  "unavailable",
  "unknown",
]);

export const productSchema = z
  .looseObject({
    product: z.string(),
    price_rupiah: priceRupiahSchema.nullable(),
    availability: availabilitySchema,
    pertamina_updated_at: optionalIsoDateTime,
    /** When this price took effect upstream (same value as `pertamina_updated_at` today). */
    effective_from: nullableIsoDateTime,
    /** When the pipeline observed this price (the province `synced_at`). */
    observed_at: nullableIsoDateTime,
    /**
     * Reserved stub (TY-10): never emitted by the pipeline and never
     * rendered by the UI until a verified non-Pertamina source exists.
     */
    brand: z.string().min(1).nullable().optional(),
  })
  .superRefine((product, ctx) => {
    if (product.availability === "available") {
      if (product.price_rupiah === null || product.price_rupiah < 1) {
        ctx.addIssue({
          code: "custom",
          path: ["price_rupiah"],
          message: "available products require a positive price_rupiah",
        });
      }
    } else if (product.availability === "unavailable") {
      if (product.price_rupiah !== null) {
        ctx.addIssue({
          code: "custom",
          path: ["price_rupiah"],
          message: "unavailable products require a null price_rupiah",
        });
      }
    } else if (product.price_rupiah === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["price_rupiah"],
        message: "price_rupiah 0 is never emitted; use null when unavailable",
      });
    }
  });

/** Canonical product names accepted by the pipeline (display order lives in `./products`). */
export const knownProductNames = PRODUCT_ORDER;

export const indexProvinceEntrySchema = z.looseObject({
  name: z.string(),
  slug: z.string(),
  path: z.string(),
  pertamina_updated_at: isoDateTimeSchema.nullable(),
  synced_at: isoDateTimeSchema,
  products_count: nonNegativeInt,
  file_size_bytes: nonNegativeInt,
});

export const indexResponseSchema = z.looseObject({
  api_name: z.string(),
  version: supportedVersionSchema,
  author: z.string(),
  github_repository: z.string(),
  ...sourceMetaShape,
  synced_at: isoDateTimeSchema,
  pertamina_updated_at: isoDateTimeSchema.nullable(),
  provinsi_count: nonNegativeInt,
  provinsi: z.record(z.string(), indexProvinceEntrySchema),
  endpoints: z.record(z.string(), z.string()),
});

export const provinceResponseSchema = z.looseObject({
  province: z.string(),
  province_slug: z.string(),
  pertamina_updated_at: isoDateTimeSchema.nullable(),
  ...sourceMetaShape,
  synced_at: isoDateTimeSchema,
  products: z.array(productSchema),
});

export const nationalResponseSchema = z.looseObject({
  version: supportedVersionSchema,
  ...sourceMetaShape,
  synced_at: isoDateTimeSchema,
  pertamina_updated_at: isoDateTimeSchema.nullable(),
  provinces: z.array(provinceResponseSchema),
});

export const historyPointSchema = z.looseObject({
  date: z.iso.date(),
  price_rupiah: z.int().min(1).max(MAX_PRICE_RUPIAH),
});

export const historyResponseSchema = z.looseObject({
  province: z.string(),
  province_slug: z.string(),
  synced_at: optionalIsoDateTime,
  generated_at: optionalIsoDateTime,
  products: z.record(z.string(), z.array(historyPointSchema)),
});

export const historyIndexEntrySchema = z.looseObject({
  slug: z.string(),
  name: z.string(),
  path: z.string(),
  point_count: nonNegativeInt,
});

export const historyIndexResponseSchema = z.looseObject({
  count: nonNegativeInt,
  synced_at: optionalIsoDateTime,
  generated_at: optionalIsoDateTime,
  provinsi: z.array(historyIndexEntrySchema),
});

export const priceChangeEventSchema = z.looseObject({
  date: z.iso.date(),
  province: z.string(),
  province_slug: z.string(),
  product: z.string(),
  old_price: z.int().min(1).max(MAX_PRICE_RUPIAH),
  new_price: z.int().min(1).max(MAX_PRICE_RUPIAH),
  change_absolute: z.int(),
  change_percent: z.number().finite(),
});

export const historyFeedResponseSchema = z.looseObject({
  version: supportedVersionSchema.optional(),
  synced_at: isoDateTimeSchema,
  generated_at: optionalIsoDateTime,
  count: nonNegativeInt,
  events: z.array(priceChangeEventSchema),
});

export const changesFeedItemSchema = z.looseObject({
  id: z.string(),
  date: z.iso.date(),
  province: z.string(),
  province_slug: z.string(),
  product: z.string(),
  old_price: z.int(),
  new_price: z.int(),
  change_absolute: z.int(),
  change_percent: z.number().finite(),
  title: z.string(),
  description: z.string(),
  url: z.string(),
  pubDate: z.string(),
});

export const changesFeedResponseSchema = z.looseObject({
  version: supportedVersionSchema.optional(),
  title: z.string(),
  description: z.string(),
  synced_at: isoDateTimeSchema,
  count: nonNegativeInt,
  items: z.array(changesFeedItemSchema),
});

/** RSS document body served at /v1/changes.xml (not JSON; schema is a string). */
export const changesFeedXmlSchema = z.string();
