import type { ProvinceResponse } from "@/types/fuels/api";
import { productSlug } from "@/utils/slug";

export { productSlug };
import { PRODUCT_ORDER } from "@/types/fuels/products";

/**
 * Canonical display order for fuel products, mirroring the prototype matrix.
 * Unknown products sort after the known set, alphabetically. The canonical
 * list itself lives in `@/types/products` (single source with the wire
 * types, TY-07) and is re-exported here for existing callers.
 */
export { PRODUCT_ORDER };

export function productRank(name: string): number {
  const index = (PRODUCT_ORDER as readonly string[]).indexOf(name);
  return index === -1 ? PRODUCT_ORDER.length : index;
}

export function sortProductNames(names: string[]): string[] {
  return [...names].sort((a, b) => {
    const rank = productRank(a) - productRank(b);
    return rank !== 0 ? rank : a.localeCompare(b, "id");
  });
}

/**
 * Extracts distinct product names from an array of province responses.
 * Uses a Set for O(1) lookup deduplication and returns the names
 * in insertion order (first-seen order across provinces).
 */
export function extractDistinctProducts(
  provinces: ProvinceResponse[]
): string[] {
  const names = new Set<string>();
  for (const province of provinces) {
    for (const product of province.products) {
      names.add(product.product);
    }
  }
  return Array.from(names);
}

/**
 * Products whose retail price is set by the government (subsidised), using
 * canonical v1 names. `BIOSOLAR NON SUBSIDI` is deliberately excluded: the
 * upstream name carries the "non-subsidi" qualifier.
 */
export const SUBSIDISED_PRODUCTS: ReadonlySet<string> = new Set([
  "PERTALITE",
  "BIOSOLAR",
]);

export function isSubsidisedProduct(productName: string): boolean {
  return SUBSIDISED_PRODUCTS.has(productName.trim().toUpperCase());
}

/**
 * Resolves a `/produk/:slug` value back to a canonical product name, e.g.
 * `pertamax-green-95` becomes `PERTAMAX GREEN 95`. The slug rule itself is
 * the shared `productSlug` from `slug.ts` (re-exported above).
 */
export function findProductBySlug(
  slug: string,
  productNames: Iterable<string>
): string | null {
  const target = slug.trim().toLowerCase();
  for (const name of productNames) {
    if (productSlug(name) === target) return name;
  }
  return null;
}

/**
 * Color mapping for fuel product types — gives each product a visual identity.
 * Falls back to the brand orange palette for unknown products.
 *
 * Every `from`/`to` value is in the luminance band that keeps at least 3:1
 * contrast (WCAG non-text) against both the light surface `#fafaf9` and the
 * dark surface `#0c0a09`, so chart marks stay visible in both themes.
 * The `product-color` unit test computes the ratios and fails on drift.
 */

interface ProductColor {
  from: string;
  to: string;
}

export const PRODUCT_COLORS: Record<string, ProductColor> = {
  pertalite: { from: "#16a34a", to: "#15803d" },
  pertamax: { from: "#3b82f6", to: "#2563eb" },
  "pertamax turbo": { from: "#ef4444", to: "#dc2626" },
  "pertamax green 95": { from: "#059669", to: "#047857" },
  biosolar: { from: "#d97706", to: "#b45309" },
  solar: { from: "#d97706", to: "#b45309" },
  dexlite: { from: "#6366f1", to: "#4f46e5" },
  "pertamina dex": { from: "#8b5cf6", to: "#7c3aed" },
  "bio solar": { from: "#0d9488", to: "#0f766e" },
  "biosolar non subsidi": { from: "#0d9488", to: "#0f766e" },
  "pertamax pertashop": { from: "#ec4899", to: "#db2777" },
};

export function getProductColor(productName: string): ProductColor {
  const key = productName.toLowerCase();
  return PRODUCT_COLORS[key] ?? { from: "#ea580c", to: "#c2410c" };
}
