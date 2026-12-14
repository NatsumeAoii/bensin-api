export const PRODUCTION_ORIGIN = "https://portfolio.whub.my.id";

/**
 * Builds an absolute canonical URL for a route, preserving the deployment
 * base path (for example `/bensin-api/` on GitHub Pages).
 */
export function buildCanonicalUrl(
  path: string,
  baseUrl: string,
  origin: string
): string {
  const base = new URL(baseUrl, origin);
  const relativePath = path === "/" ? "" : `${path.replace(/^\/+|\/+$/g, "")}/`;
  return new URL(relativePath, base).href;
}

export function getOrigin(): string {
  return typeof window !== "undefined" && window.location.origin
    ? window.location.origin
    : PRODUCTION_ORIGIN;
}

/** Canonical URL for a route path using the current base and origin. */
export function getCanonicalUrl(path: string): string {
  return buildCanonicalUrl(path, import.meta.env.BASE_URL, getOrigin());
}

/** Absolute URL for a deployed file path (no trailing-slash forcing). */
export function getFileUrl(filePath: string): string {
  const base = new URL(import.meta.env.BASE_URL, getOrigin());
  return new URL(filePath.replace(/^\/+/, ""), base).href;
}
