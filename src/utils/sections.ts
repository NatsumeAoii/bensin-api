/**
 * Main-nav section membership. Fuels and Stations each own several routes
 * that do not share a URL prefix (e.g. `/harga` and `/provinsi`), so the
 * header tabs need an explicit list rather than NavLink's prefix match.
 */
export const FUELS_OVERVIEW_PATH = "/bahan-bakar";

export const FUELS_SECTION_PATHS = [
  FUELS_OVERVIEW_PATH,
  "/harga",
  "/peringkat",
  "/perubahan",
  "/provinsi",
  "/produk",
  "/nasional",
] as const;

export const STATIONS_SECTION_PATHS = ["/lokasi"] as const;

export const TRIPS_SECTION_PATHS = ["/perjalanan"] as const;

export function isPathInSection(
  pathname: string,
  paths: readonly string[]
): boolean {
  return paths.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`)
  );
}
