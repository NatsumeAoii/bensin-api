import { useEffect } from "react";
import { useLocaleStore } from "@/app/stores/locale-store";
import { resolveTranslation } from "@/i18n/translations";
import { getCanonicalUrl } from "./canonical-url";

const BASE_TITLE = "Pertamindex";

export interface MetaTagOptions {
  title?: string;
  description?: string;
  /** Route path (e.g. "/provinsi/aceh"); canonical and og:url derive from it. */
  path?: string;
  /** Explicit absolute URL; takes precedence over `path`. */
  url?: string;
  image?: string;
  type?: string;
  noindex?: boolean;
}

function setMeta(property: string, content: string): HTMLMetaElement {
  let el = document.head.querySelector<HTMLMetaElement>(
    `meta[property="${property}"]`
  );
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute("property", property);
    document.head.appendChild(el);
  }
  el.content = content;
  return el;
}

function setNameMeta(name: string, content: string): HTMLMetaElement {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[name="${name}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute("name", name);
    document.head.appendChild(el);
  }
  el.content = content;
  return el;
}

interface TagSnapshot {
  selector: string;
  el: HTMLMetaElement | null;
  content: string;
}

function snapshotMeta(selector: string): TagSnapshot {
  const el = document.head.querySelector<HTMLMetaElement>(selector);
  return { selector, el, content: el?.content ?? "" };
}

function restoreMeta(snapshot: TagSnapshot): void {
  if (snapshot.el) {
    snapshot.el.content = snapshot.content;
    if (!snapshot.el.isConnected) document.head.appendChild(snapshot.el);
  } else {
    removeMeta(snapshot.selector);
  }
}

function removeMeta(selector: string): void {
  document.head.querySelector(selector)?.remove();
}

/**
 * Single authority for page metadata: document title, the standard
 * meta description, canonical link, Open Graph, and Twitter Card tags.
 * `useDocumentTitle` delegates here; pages should not set the title twice.
 * Previous tag values are restored on unmount.
 */
export function useMetaTags(options: MetaTagOptions): void {
  const locale = useLocaleStore((s) => s.locale);
  const {
    title,
    path,
    url,
    image,
    type = "website",
    noindex = false,
  } = options;
  const description =
    options.description ??
    resolveTranslation(locale, "meta.defaultDescription");
  // Only an explicit path/url makes this hook own the canonical link.
  // Legacy callers that pair useMetaTags with useCanonicalUrl keep owning
  // the link there; og:url then follows the link they set (UT-11/UT-12).
  const explicitCanonical = url ?? (path ? getCanonicalUrl(path) : null);
  const canonical = explicitCanonical;

  useEffect(() => {
    const defaultTitle = resolveTranslation(locale, "meta.defaultTitle");
    const fullTitle = `${title ?? defaultTitle} — ${BASE_TITLE}`;
    const snapshots = [
      snapshotMeta('meta[property="og:title"]'),
      snapshotMeta('meta[property="og:description"]'),
      snapshotMeta('meta[property="og:type"]'),
      snapshotMeta('meta[property="og:url"]'),
      snapshotMeta('meta[property="og:locale"]'),
      snapshotMeta('meta[property="og:image"]'),
      snapshotMeta('meta[name="description"]'),
      snapshotMeta('meta[name="twitter:card"]'),
      snapshotMeta('meta[name="twitter:title"]'),
      snapshotMeta('meta[name="twitter:description"]'),
      snapshotMeta('meta[name="twitter:image"]'),
      snapshotMeta('meta[name="robots"]'),
    ];
    const prevTitle = document.title;
    const canonicalLink = document.head.querySelector<HTMLLinkElement>(
      'link[rel="canonical"]'
    );
    const prevCanonical = canonicalLink?.getAttribute("href") ?? null;

    document.title = fullTitle;
    setMeta("og:title", fullTitle);
    setMeta("og:description", description);
    setNameMeta("description", description);
    setMeta("og:type", type);
    const ogUrlValue = canonical ?? canonicalLink?.href ?? getCanonicalUrl("/");
    setMeta("og:url", ogUrlValue);
    setMeta("og:locale", locale === "en" ? "en_US" : "id_ID");
    setNameMeta("twitter:card", image ? "summary_large_image" : "summary");
    setNameMeta("twitter:title", fullTitle);
    setNameMeta("twitter:description", description);

    let link = canonicalLink;
    if (canonical) {
      if (!link) {
        link = document.createElement("link");
        link.rel = "canonical";
        document.head.appendChild(link);
      }
      link.href = canonical;
    }

    if (image) {
      setMeta("og:image", image);
      setNameMeta("twitter:image", image);
    } else {
      removeMeta('meta[property="og:image"]');
      removeMeta('meta[name="twitter:image"]');
    }

    if (noindex) {
      setNameMeta("robots", "noindex, follow");
    } else {
      removeMeta('meta[name="robots"]');
    }

    return () => {
      document.title = prevTitle;
      for (const snapshot of snapshots) restoreMeta(snapshot);
      if (prevCanonical === null) {
        link?.remove();
      } else if (link) {
        link.href = prevCanonical;
      }
    };
  }, [title, description, canonical, image, type, noindex, locale]);
}
