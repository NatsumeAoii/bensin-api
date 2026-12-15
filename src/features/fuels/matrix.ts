import type { ProvinceResponse } from "@/types/fuels/api";

export type MatrixBucket = "available" | "unavailable" | "missing" | "unknown";

export interface MatrixCell {
  bucket: MatrixBucket;
  /** Numeric price when the product is actually sold here. */
  price: number | null;
}

/**
 * Bucket for one province × product cell. `missing` means the province
 * payload has no entry for the product at all; `unavailable` means an entry
 * exists but is not sold here; `unknown` keeps the upstream unknown state
 * distinct instead of guessing.
 */
export function matrixCell(
  province: ProvinceResponse,
  product: string
): MatrixCell {
  const item = province.products.find((p) => p.product === product);
  if (!item) return { bucket: "missing", price: null };
  if (item.availability === "available" && item.price_rupiah != null) {
    return { bucket: "available", price: item.price_rupiah };
  }
  if (item.availability === "unknown")
    return { bucket: "unknown", price: null };
  return { bucket: "unavailable", price: null };
}
