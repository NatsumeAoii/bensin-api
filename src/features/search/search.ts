/**
 * Province and general text search utilities.
 *
 * Matching is case-insensitive, diacritics-insensitive, token-AND, and
 * alias-aware: every whitespace-separated query token must be found, and
 * well-known Indonesian place aliases (jogja/yogyakarta, dki/jakarta, ...)
 * match each other. A whitespace-only query matches everything — trimming
 * must happen before the empty check.
 */

import type { IndexProvinceEntry } from "@/types/fuels/api";

const MAX_QUERY_LENGTH = 100;

/** Alias groups: any member expands to every other member. */
export const SEARCH_ALIASES: Record<string, string[]> = {
  jogja: ["yogyakarta", "diy", "jogjakarta"],
  yogya: ["yogyakarta", "diy", "jogja"],
  jogjakarta: ["yogyakarta", "diy", "jogja"],
  yogyakarta: ["jogja", "diy"],
  diy: ["yogyakarta", "jogja"],
  dki: ["jakarta"],
  jakarta: ["dki"],
  jkt: ["jakarta", "dki"],
  ntb: ["nusa tenggara barat"],
  ntt: ["nusa tenggara timur"],
};

/** Lowercases, strips diacritics, and collapses whitespace runs. */
export function normalizeForSearch(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // combining diacritical marks U+0300–U+036F
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Truncates to the query cap, then normalizes (trim included). */
export function normalizeQuery(query: string): string {
  return normalizeForSearch(query.slice(0, MAX_QUERY_LENGTH));
}

/**
 * Alias expansions for a token. Uses an own-property lookup so hostile
 * tokens like "__proto__" or "constructor" never resolve to prototypes.
 */
export function searchAliasesFor(token: string): string[] {
  return Object.prototype.hasOwnProperty.call(SEARCH_ALIASES, token)
    ? SEARCH_ALIASES[token]
    : [];
}

/** Splits a query into normalized tokens. */
export function tokenizeQuery(query: string): string[] {
  const normalized = normalizeQuery(query);
  return normalized ? normalized.split(" ") : [];
}

/**
 * Returns the normalized text plus alias expansions for every token in it,
 * so a token-AND match can treat aliases as if they were written in the text.
 */
export function expandSearchText(text: string): string {
  const normalized = normalizeForSearch(text);
  if (!normalized) return normalized;
  const additions = new Set<string>();
  for (const token of normalized.split(" ")) {
    for (const alias of searchAliasesFor(token)) additions.add(alias);
  }
  return additions.size
    ? `${normalized} ${[...additions].join(" ")}`
    : normalized;
}

function tokenMatches(expandedHaystack: string, token: string): boolean {
  if (expandedHaystack.includes(token)) return true;
  return searchAliasesFor(token).some((alias) =>
    expandedHaystack.includes(alias)
  );
}

/**
 * Token-AND match: every query token (or one of its aliases) must appear in
 * the expanded haystack. An empty/whitespace-only query matches everything.
 */
export function matchesSearchQuery(haystack: string, query: string): boolean {
  const tokens = tokenizeQuery(query);
  if (tokens.length === 0) return true;
  const expanded = expandSearchText(haystack);
  return tokens.every((token) => tokenMatches(expanded, token));
}

/**
 * Generic filter over an arbitrary list, selecting the searchable text from
 * each item. The query is truncated to 100 characters before matching.
 *
 * @example
 * filterByName(provinces, (p) => p.name, "jawa")
 */
export function filterByName<T>(
  items: T[],
  getName: (item: T) => string,
  query: string
): T[] {
  if (tokenizeQuery(query).length === 0) return items;
  return items.filter((item) => matchesSearchQuery(getName(item), query));
}

/**
 * Filters index province entries by name using token-AND substring match.
 * Thin wrapper over {@link filterByName} preserved for existing call sites.
 *
 * @example
 * filterProvinces(provinces, "jawa")   // provinces with "jawa" in name
 * filterProvinces(provinces, "")       // all provinces (no filter)
 * filterProvinces(provinces, "XYZ")    // [] if no match
 */
export function filterProvinces(
  provinces: IndexProvinceEntry[],
  query: string
): IndexProvinceEntry[] {
  return filterByName(provinces, (p) => p.name, query);
}
