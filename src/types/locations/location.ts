/**
 * Types for the location directory served from /lokasi/.
 *
 * The location feed is separate from the v1 fuel snapshot. It has no
 * coordinates: every record carries text only, and Maps links are search
 * handoffs rather than verified pins.
 *
 * Wire types are derived from the runtime schemas in `./location-schemas`
 * with `z.infer` (TY-01), including the per-family freshness fields
 * (`generated_at` / `synced_at` / `status`, TY-06). The normalized
 * `LocationRecord` / `LocationIndexItem` shapes at the bottom are UI-level
 * types built by `src/utils/location.ts`, not wire shapes.
 */
import type { z } from "../zod";
import { locationFamilySchema } from "./location-schemas";
import type {
  brightCityIndexEntrySchema,
  brightCityResponseSchema,
  brightIndexSchema,
  brightOutletSchema,
  evIndexSchema,
  evOutletSchema,
  evProvinceIndexEntrySchema,
  evProvinceResponseSchema,
  locationCatalogSchema,
  locationCatalogSectionSchema,
  locationFamilyMetaSchema,
  locationSummarySchema,
  locationValidationCheckSchema,
  lpgIndexSchema,
  lpgLocationSchema,
  lpgProvinceIndexEntrySchema,
  lpgProvinceResponseSchema,
  spbuCityIndexEntrySchema,
  spbuCityResponseSchema,
  spbuIndexSchema,
  spbuOutletSchema,
  spbuProvinceIndexEntrySchema,
} from "./location-schemas";

export const LOCATION_FAMILIES = locationFamilySchema.options;

export type LocationFamily = z.infer<typeof locationFamilySchema>;

export type LocationPartition = z.infer<
  typeof locationFamilyMetaSchema
>["partition"];

export type LocationFamilyMeta = z.infer<typeof locationFamilyMetaSchema>;
export type LocationCatalogSection = z.infer<
  typeof locationCatalogSectionSchema
>;
export type LocationCatalogResponse = z.infer<typeof locationCatalogSchema>;
export type LocationValidationCheck = z.infer<
  typeof locationValidationCheckSchema
>;
export type LocationSummaryResponse = z.infer<typeof locationSummarySchema>;

export type SpbuCityIndexEntry = z.infer<typeof spbuCityIndexEntrySchema>;
export type SpbuProvinceIndexEntry = z.infer<
  typeof spbuProvinceIndexEntrySchema
>;
export type SpbuIndexResponse = z.infer<typeof spbuIndexSchema>;

export type LpgProvinceIndexEntry = z.infer<typeof lpgProvinceIndexEntrySchema>;
export type LpgIndexResponse = z.infer<typeof lpgIndexSchema>;

export type EvProvinceIndexEntry = z.infer<typeof evProvinceIndexEntrySchema>;
export type EvIndexResponse = z.infer<typeof evIndexSchema>;

export type BrightCityIndexEntry = z.infer<typeof brightCityIndexEntrySchema>;
export type BrightIndexResponse = z.infer<typeof brightIndexSchema>;

export type LocationIndexResponse =
  SpbuIndexResponse | LpgIndexResponse | EvIndexResponse | BrightIndexResponse;

export type SpbuOutlet = z.infer<typeof spbuOutletSchema>;
export type SpbuCityResponse = z.infer<typeof spbuCityResponseSchema>;

export type LpgLocation = z.infer<typeof lpgLocationSchema>;
export type LpgProvinceResponse = z.infer<typeof lpgProvinceResponseSchema>;

export type EvOutlet = z.infer<typeof evOutletSchema>;
export type EvProvinceResponse = z.infer<typeof evProvinceResponseSchema>;

export type BrightOutlet = z.infer<typeof brightOutletSchema>;
export type BrightCityResponse = z.infer<typeof brightCityResponseSchema>;

export type LocationPayload =
  | SpbuCityResponse
  | LpgProvinceResponse
  | EvProvinceResponse
  | BrightCityResponse;

export type LocationBadgeTone =
  "accent" | "accent2" | "good" | "warn" | "neutral";

export interface LocationBadge {
  label: string;
  tone: LocationBadgeTone;
}

/**
 * A normalized row used by every list, address cell, and detail sheet.
 * `shareKey` is the stable, URL-safe JSON key used to reopen the sheet.
 */
export interface LocationRecord {
  family: LocationFamily;
  shareKey: string;
  keyParts: string[];
  id: string;
  title: string;
  kind: string;
  address: string | null;
  city: string | null;
  province: string | null;
  badges: LocationBadge[];
  status: string;
  source: string;
  mapsParts: string[];
}

export interface LocationIndexItem {
  family: LocationFamily;
  slug: string;
  name: string;
  count: number;
  cityCount?: number;
  agentCount?: number;
  outletCount?: number;
  spkluCount?: number;
  spbkluCount?: number;
  stores?: number;
  cafes?: number;
  addressCount?: number;
}
