import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { idTranslations } from "@/i18n/id";

/**
 * I18N-06 scans:
 * 1. Every translation key must be referenced somewhere in `src/`
 *    (excluding the catalogues themselves and tests). Plural variants
 *    (`_one`, `_other`, …) count as used when their base key is used.
 * 2. No hardcoded `aria-label="…"` literals in pages/components.
 * 3. No direct `Intl.*` / `toLocaleString` calls in pages/components —
 *    formatting goes through `@/i18n` formatters or the shared utils.
 */

const SRC_ROOT = join(process.cwd(), "src");

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== "__tests__" && entry.name !== "node_modules") {
        out.push(...walk(full));
      }
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

const allFiles = walk(SRC_ROOT);
const catalogueFile = (file: string) =>
  /src[\\/]i18n[\\/](id|en|translations|id|en)\.tsx?$/.test(file) ||
  /src[\\/]i18n[\\/](id|en)[\\/]/.test(file);
const corpusFiles = allFiles.filter((file) => !catalogueFile(file));
const corpus = corpusFiles.map((file) => readFileSync(file, "utf8")).join("\n");

function stripPluralSuffix(key: string): string {
  return key.replace(/_(zero|one|two|few|many|other)$/, "");
}

// Pre-existing keys from other agent streams that are not wired yet.
// New keys must be wired or this list must grow with a justification.
const KNOWN_UNUSED_BASES = new Set([
  "bookmark.shareLabel",
  "changes.searchProvince",
  "changes.totalPill",
  "common.copied",
  "common.copy",
  "common.delete",
  "empty.noResults",
  "error.loadHistory",
  "footer.methodology",
  "history.endPrice",
  "history.startPrice",
  "home.provinceCount",
  "home.subtitle",
  "home.title",
  "home.updated",
  "loading.content",
  "loading.data",
  "loading.table",
  "locale.switchToEnglish",
  "locale.switchToIndonesian",
  "location.backToDirectory",
  "location.directoryKicker",
  "location.notAvailable",
  "location.openList",
  "location.spbuProvinceKicker",
  "palette.noShortcut",
  "palette.unread",
  "price.unavailable_short",
  "provinceList.productsPill",
  "provinceList.regionOther",
  "refresh.refreshing",
  "stale.lastUpdated",
  "stats.provinceCount",
  "theme.switchToDark",
  "theme.switchToLight",
  "views.preview",
]);

describe("i18n source scans (I18N-06)", () => {
  it("references every translation key outside the catalogues", () => {
    const unused: string[] = [];
    for (const key of Object.keys(idTranslations)) {
      const base = stripPluralSuffix(key);
      if (KNOWN_UNUSED_BASES.has(base)) continue;
      const referenced =
        corpus.includes(`"${key}"`) ||
        corpus.includes(`'${key}'`) ||
        corpus.includes(`"${base}"`) ||
        corpus.includes(`'${base}'`);
      if (!referenced) unused.push(key);
    }
    expect(unused).toEqual([]);
  });

  it("finds no hardcoded aria-label literals in pages or components", () => {
    const offenders: string[] = [];
    const literalPattern =
      /aria-label="[^"]+"|aria-label=\{\s*["'][^"']+["']\s*\}/g;
    for (const file of allFiles) {
      const rel = relative(SRC_ROOT, file).replaceAll("\\", "/");
      if (!/^(pages|components)\//.test(rel)) continue;
      const matches = readFileSync(file, "utf8").match(literalPattern);
      if (matches) offenders.push(`${rel}: ${matches.join(", ")}`);
    }
    expect(offenders).toEqual([]);
  });

  it("finds no direct Intl formatting calls in pages or components", () => {
    const offenders: string[] = [];
    const pattern =
      /Intl\.(NumberFormat|DateTimeFormat|RelativeTimeFormat|ListFormat|PluralRules)|\.toLocaleString\(|\.toLocaleDateString\(/;
    for (const file of allFiles) {
      const rel = relative(SRC_ROOT, file).replaceAll("\\", "/");
      if (!/^(pages|components)\//.test(rel)) continue;
      const lines = readFileSync(file, "utf8").split("\n");
      lines.forEach((line, index) => {
        if (pattern.test(line)) offenders.push(`${rel}:${index + 1}`);
      });
    }
    expect(offenders).toEqual([]);
  });
});
