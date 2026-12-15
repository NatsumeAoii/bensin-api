import type { ProvinceResponse } from "@/types/fuels/api";
import type { TranslationKey } from "@/i18n/translations";

export interface Region {
  name: string;
  /** i18n key for the localized region name ("Jawa" vs "Java"). */
  labelKey: TranslationKey;
  slugs: string[];
}

/** Fallback group key for slugs no region claims (UT-16). */
export const FALLBACK_REGION_KEY = "other";

export const OTHER_REGION: Region = {
  name: "Lainnya",
  labelKey: "region.other",
  slugs: [],
};

export const REGION_MAP: Record<string, Region> = {
  sumatera: {
    name: "Sumatera",
    labelKey: "region.sumatera",
    slugs: [
      "aceh",
      "sumatera-utara",
      "sumatera-barat",
      "riau",
      "jambi",
      "sumatera-selatan",
      "bengkulu",
      "lampung",
      "kepulauan-bangka-belitung",
      "kepulauan-riau",
    ],
  },
  jawa: {
    name: "Jawa",
    labelKey: "region.jawa",
    slugs: [
      "dki-jakarta",
      "jawa-barat",
      "jawa-tengah",
      "di-yogyakarta",
      "jawa-timur",
      "banten",
    ],
  },
  kalimantan: {
    name: "Kalimantan",
    labelKey: "region.kalimantan",
    slugs: [
      "kalimantan-barat",
      "kalimantan-tengah",
      "kalimantan-selatan",
      "kalimantan-timur",
      "kalimantan-utara",
    ],
  },
  sulawesi: {
    name: "Sulawesi",
    labelKey: "region.sulawesi",
    slugs: [
      "sulawesi-utara",
      "sulawesi-tengah",
      "sulawesi-selatan",
      "sulawesi-tenggara",
      "gorontalo",
      "sulawesi-barat",
    ],
  },
  bali_nt: {
    name: "Bali & Nusa Tenggara",
    labelKey: "region.baliNusaTenggara",
    slugs: ["bali", "nusa-tenggara-barat", "nusa-tenggara-timur"],
  },
  maluku: {
    name: "Maluku",
    labelKey: "region.maluku",
    slugs: ["maluku", "maluku-utara"],
  },
  papua: {
    name: "Papua",
    labelKey: "region.papua",
    slugs: [
      "papua",
      "papua-barat",
      "papua-tengah",
      "papua-pegunungan",
      "papua-selatan",
      "papua-barat-daya",
    ],
  },
};

const slugToRegion = new Map<string, string>();
for (const [regionKey, region] of Object.entries(REGION_MAP)) {
  for (const slug of region.slugs) {
    slugToRegion.set(slug, regionKey);
  }
}

export function getRegion(slug: string): string | null {
  return slugToRegion.get(slug) ?? null;
}

/** Region record for a group key, falling back to the "other" region. */
export function getRegionInfo(key: string): Region {
  return REGION_MAP[key] ?? OTHER_REGION;
}

/**
 * Groups provinces by region. Slugs no region claims land in
 * `FALLBACK_REGION_KEY` ("other") instead of being silently dropped, so a
 * new upstream province is visible rather than missing (UT-16).
 */
export function groupByRegion(
  provinces: ProvinceResponse[]
): Map<string, ProvinceResponse[]> {
  const groups = new Map<string, ProvinceResponse[]>();
  for (const province of provinces) {
    const regionKey = getRegion(province.province_slug) ?? FALLBACK_REGION_KEY;
    const list = groups.get(regionKey) ?? [];
    list.push(province);
    groups.set(regionKey, list);
  }
  return groups;
}
