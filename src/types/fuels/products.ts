/**
 * Canonical fuel-product names, single source of truth for the wire types.
 *
 * The pipeline canonicalizes upstream names through `PRODUCT_CANONICAL_MAP`
 * (`pipeline/config.py`); these nine names are its current output values.
 * `PRODUCT_ORDER` is the display/sort order shared by the types layer and
 * `src/utils/products.ts` (which re-exports it).
 *
 * Upstream may still emit a name outside this set. `ProductName` therefore
 * tolerates any string: known names keep autocomplete/type narrowing via
 * `KnownProductName`, unknown names remain plain `string`.
 */
export const PRODUCT_ORDER = [
  "PERTALITE",
  "PERTAMAX",
  "PERTAMAX TURBO",
  "PERTAMAX GREEN 95",
  "PERTAMAX PERTASHOP",
  "DEXLITE",
  "PERTAMINA DEX",
  "BIOSOLAR",
  "BIOSOLAR NON SUBSIDI",
] as const;

export type KnownProductName = (typeof PRODUCT_ORDER)[number];

/** A product name: a known canonical name, or any tolerated upstream string. */
export type ProductName = KnownProductName | (string & {});

export function isKnownProductName(name: string): name is KnownProductName {
  return (PRODUCT_ORDER as readonly string[]).includes(name);
}
