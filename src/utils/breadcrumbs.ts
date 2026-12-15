import type { PageCrumb } from "@/components/shared/PageHeader";
import type { TranslationKey } from "@/i18n";
import { FUELS_OVERVIEW_PATH } from "@/utils/sections";

export type CrumbTranslator = (
  key: TranslationKey,
  params?: Record<string, string | number>
) => string;

/**
 * Breadcrumb roots mirror the main navigation. Section pages start with the
 * section tab (linking to its landing page) instead of a generic
 * "Overview /" prefix, so the trail says where the reader actually is.
 */

/** Fuels, e.g. `Fuels / Price rankings`. */
export function fuelsCrumbs(
  t: CrumbTranslator,
  ...trail: PageCrumb[]
): PageCrumb[] {
  return [{ label: t("nav.prices"), to: FUELS_OVERVIEW_PATH }, ...trail];
}

/** Stations, e.g. `Stations / SPBU / Aceh`. */
export function stationsCrumbs(
  t: CrumbTranslator,
  ...trail: PageCrumb[]
): PageCrumb[] {
  return [{ label: t("nav.locations"), to: "/lokasi" }, ...trail];
}

/** Explore utilities (watchlist, my stations, saved views). */
export function exploreCrumbs(
  t: CrumbTranslator,
  ...trail: PageCrumb[]
): PageCrumb[] {
  return [{ label: t("nav.more") }, ...trail];
}

/** Trips, e.g. `Trips / Trip calculator`. */
export function tripsCrumbs(
  t: CrumbTranslator,
  ...trail: PageCrumb[]
): PageCrumb[] {
  return [{ label: t("nav.trip"), to: "/perjalanan" }, ...trail];
}

/** Site/meta pages (status, API, downloads, trust pages) hang off the brand. */
export function siteCrumbs(...trail: PageCrumb[]): PageCrumb[] {
  return [{ label: "Pertamindex", to: "/" }, ...trail];
}
