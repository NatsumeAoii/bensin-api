import { useEffect } from "react";
import { getCanonicalUrl } from "../utils/canonical-url";
import { useMetaTags } from "../utils/meta-tags";

export { buildCanonicalUrl } from "../utils/canonical-url";
export { getCanonicalUrl, getFileUrl } from "../utils/canonical-url";

/**
 * @deprecated `useMetaTags` is the single title authority (UT-12). This
 * wrapper delegates to it so legacy call sites keep working without a
 * second title setter fighting over `document.title`.
 */
export function useDocumentTitle(title: string | null): void {
  useMetaTags({ title: title ?? undefined });
}

/**
 * Maintains a single `<link rel="canonical">` for the given route.
 * Prefer passing `path` to `useMetaTags`, which owns the canonical too.
 */
export function useCanonicalUrl(path: string | null): void {
  useEffect(() => {
    if (path === null || typeof document === "undefined") return;

    const href = getCanonicalUrl(path);
    let link = document.head.querySelector<HTMLLinkElement>(
      'link[rel="canonical"]'
    );
    const created = link === null;
    if (link === null) {
      link = document.createElement("link");
      link.rel = "canonical";
      document.head.appendChild(link);
    }
    const previous = link.href;
    link.href = href;

    return () => {
      if (created) {
        link?.remove();
      } else if (link) {
        link.href = previous;
      }
    };
  }, [path]);
}
