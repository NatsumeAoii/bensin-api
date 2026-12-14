import { useEffect } from "react";
import type { Locale } from "@/i18n/translations";
import { getCanonicalUrl, getFileUrl } from "./canonical-url";

const LICENSE_URL =
  "https://github.com/NatsumeAoii/bensin-api/blob/main/LICENSE";

/**
 * Injects a `<script type="application/ld+json">` tag on mount and removes it on unmount.
 *
 * The effect is keyed by the serialized schema, not the object identity:
 * callers build schema literals inline, so an identity dependency would
 * remove and re-add the script node on every render. Equal content
 * leaves the existing node untouched (UT-13).
 */
export function useJsonLd(schema: Record<string, unknown> | null): void {
  const serialized = schema ? JSON.stringify(schema) : null;
  useEffect(() => {
    if (!serialized) return;
    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.textContent = serialized;
    document.head.appendChild(script);
    return () => {
      script.remove();
    };
  }, [serialized]);
}

export function websiteSchema(locale: Locale = "id"): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Pertamindex",
    url: getCanonicalUrl("/"),
    description:
      locale === "en"
        ? "Latest Indonesian fuel prices and a directory of SPBU, LPG, EV, and Bright outlets"
        : "Harga BBM terkini dan direktori SPBU, LPG, EV, serta Bright Indonesia",
    inLanguage: ["id", "en"],
    license: LICENSE_URL,
  };
}

export interface DatasetSchemaOptions {
  locale?: Locale;
  temporalCoverage?: string;
}

export function datasetSchema(
  provinceName: string,
  slug?: string,
  options: DatasetSchemaOptions = {}
): Record<string, unknown> {
  const locale = options.locale ?? "id";
  const filePath = slug ? `/v1/provinsi/${slug}.json` : "/v1/nasional.json";
  return {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name:
      locale === "en"
        ? `Fuel prices in ${provinceName}`
        : `Harga BBM ${provinceName}`,
    description:
      locale === "en"
        ? `Dataset of official Pertamina fuel prices in ${provinceName}, Indonesia, published by Pertamindex from the MyPertamina feed.`
        : `Dataset harga bahan bakar minyak di provinsi ${provinceName}, Indonesia, dari Pertamindex berdasarkan data resmi Pertamina.`,
    url: slug ? getCanonicalUrl(`/provinsi/${slug}`) : getCanonicalUrl("/"),
    inLanguage: locale,
    isAccessibleForFree: true,
    license: LICENSE_URL,
    spatialCoverage: {
      "@type": "Place",
      name: `${provinceName}, Indonesia`,
    },
    ...(options.temporalCoverage
      ? { temporalCoverage: options.temporalCoverage }
      : {}),
    variableMeasured: [
      {
        "@type": "PropertyValue",
        name: locale === "en" ? "Fuel price" : "Harga BBM",
        unitText: "IDR",
      },
    ],
    distribution: [
      {
        "@type": "DataDownload",
        name: `${provinceName} — JSON`,
        encodingFormat: "application/json",
        contentUrl: getFileUrl(filePath),
      },
    ],
    publisher: {
      "@type": "Organization",
      name: "Pertamindex",
    },
  };
}

export function nationalDatasetSchema(
  options: DatasetSchemaOptions = {}
): Record<string, unknown> {
  const locale = options.locale ?? "id";
  return {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name:
      locale === "en"
        ? "Indonesian fuel prices by province"
        : "Harga BBM Indonesia per provinsi",
    description:
      locale === "en"
        ? "Dataset of official Pertamina fuel prices for all 40 Indonesian provinces and 9 fuel products, published by Pertamindex from the MyPertamina feed."
        : "Dataset harga resmi Pertamina untuk 40 provinsi di Indonesia dan 9 produk BBM, diterbitkan Pertamindex dari feed MyPertamina.",
    url: getCanonicalUrl("/nasional"),
    inLanguage: locale,
    isAccessibleForFree: true,
    license: LICENSE_URL,
    spatialCoverage: {
      "@type": "Place",
      name: "Indonesia",
    },
    ...(options.temporalCoverage
      ? { temporalCoverage: options.temporalCoverage }
      : {}),
    variableMeasured: [
      {
        "@type": "PropertyValue",
        name: locale === "en" ? "Fuel price" : "Harga BBM",
        unitText: "IDR",
      },
      {
        "@type": "PropertyValue",
        name: locale === "en" ? "Fuel product" : "Produk BBM",
      },
      {
        "@type": "PropertyValue",
        name: locale === "en" ? "Province" : "Provinsi",
      },
    ],
    distribution: [
      {
        "@type": "DataDownload",
        name: "National fuel prices (JSON)",
        encodingFormat: "application/json",
        contentUrl: getFileUrl("/v1/nasional.json"),
      },
      {
        "@type": "DataDownload",
        name: "API index (JSON)",
        encodingFormat: "application/json",
        contentUrl: getFileUrl("/v1/index.json"),
      },
    ],
    publisher: {
      "@type": "Organization",
      name: "Pertamindex",
    },
  };
}

export interface WebPageSchemaOptions {
  path?: string;
  locale?: Locale;
  description?: string;
}

export function webPageSchema(
  title: string,
  options: WebPageSchemaOptions = {}
): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: title,
    url: options.path ? getCanonicalUrl(options.path) : getCanonicalUrl("/"),
    inLanguage: options.locale ?? ["id", "en"],
    ...(options.description ? { description: options.description } : {}),
    isPartOf: {
      "@type": "WebSite",
      name: "Pertamindex",
      url: getCanonicalUrl("/"),
    },
  };
}

export interface BreadcrumbItem {
  name: string;
  path?: string;
}

export function breadcrumbListSchema(
  items: BreadcrumbItem[]
): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      ...(item.path ? { item: getCanonicalUrl(item.path) } : {}),
    })),
  };
}
