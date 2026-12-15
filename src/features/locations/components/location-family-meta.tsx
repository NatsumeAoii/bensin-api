import { LOCATION_FAMILY_ICONS } from "@/features/locations/location";
import type { LocationFamily } from "@/types/locations/location";

/**
 * Family icon renderer. The icon map and labels/blurbs/units live in
 * utils/location (UT-10 single source) — pages must not re-declare them.
 */

export function LocationFamilyIcon({
  family,
  size = 16,
}: {
  family: LocationFamily;
  size?: number;
}) {
  const Icon = LOCATION_FAMILY_ICONS[family];
  return <Icon size={size} aria-hidden="true" />;
}
