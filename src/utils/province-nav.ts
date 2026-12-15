import type { IndexProvinceEntry } from "@/types/fuels/api";

interface AdjacentSlugs {
  prev: IndexProvinceEntry | null;
  next: IndexProvinceEntry | null;
  index: number;
}

/**
 * Keyboard contract for province-to-province navigation on the detail page.
 * The visible hint renders `prevLabel`/`nextLabel`; the page binds the
 * `ArrowLeft`/`ArrowRight` keys named here.
 */
export const PROVINCE_NAV_HINT = {
  prevKey: "ArrowLeft",
  nextKey: "ArrowRight",
  prevLabel: "←",
  nextLabel: "→",
} as const;

/**
 * Returns the previous and next province entries relative to the current slug
 * in an alphabetically sorted list (Indonesian locale).
 *
 * Boundary behaviour is explicit and never wraps: at the first province
 * `prev` is null, at the last province `next` is null, and an unknown slug
 * yields `index: -1` with both neighbours null.
 */
export function getAdjacentSlugs(
  provinces: IndexProvinceEntry[],
  currentSlug: string
): AdjacentSlugs {
  const sorted = [...provinces].sort((a, b) =>
    a.name.localeCompare(b.name, "id")
  );

  const index = sorted.findIndex((p) => p.slug === currentSlug);
  if (index === -1) {
    return { prev: null, next: null, index: -1 };
  }

  return {
    prev: index > 0 ? sorted[index - 1] : null,
    next: index < sorted.length - 1 ? sorted[index + 1] : null,
    index,
  };
}
