/**
 * TypeScript types for the Pertamindex JSON responses under `/v1/`.
 *
 * Every wire type is derived from the runtime schema in `./schemas` with
 * `z.infer` (TY-01): the schema is the single source of truth, so a schema
 * change that removes or renames a field fails `tsc` here instead of
 * drifting silently. Hand-written flags kept below are UI-level aliases,
 * not wire shapes.
 */
import type { z } from "../zod";
import type {
  availabilitySchema,
  historyFeedResponseSchema,
  historyIndexEntrySchema,
  historyIndexResponseSchema,
  historyPointSchema,
  historyResponseSchema,
  indexProvinceEntrySchema,
  indexResponseSchema,
  nationalResponseSchema,
  priceChangeEventSchema,
  productSchema,
  provinceResponseSchema,
} from "./schemas";

export type { KnownProductName, ProductName } from "./products";
export { isKnownProductName } from "./products";

export type IndexProvinceEntry = z.infer<typeof indexProvinceEntrySchema>;
export type IndexResponse = z.infer<typeof indexResponseSchema>;
export type Availability = z.infer<typeof availabilitySchema>;
export type Product = z.infer<typeof productSchema>;
export type ProvinceResponse = z.infer<typeof provinceResponseSchema>;
export type NationalResponse = z.infer<typeof nationalResponseSchema>;
export type HistoryPoint = z.infer<typeof historyPointSchema>;
export type HistoryResponse = z.infer<typeof historyResponseSchema>;
export type HistoryIndexEntry = z.infer<typeof historyIndexEntrySchema>;
export type HistoryIndexResponse = z.infer<typeof historyIndexResponseSchema>;
export type PriceChangeEvent = z.infer<typeof priceChangeEventSchema>;
export type HistoryFeedResponse = z.infer<typeof historyFeedResponseSchema>;
