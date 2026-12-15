import {
  expandSearchText,
  matchesSearchQuery,
  normalizeForSearch,
  searchAliasesFor,
  tokenizeQuery,
} from "@/features/search/search";
import type { LocationSearchEntry } from "./search-index";
import type { LocationFamily } from "@/types/locations/location";

export interface RankedSearchResult {
  entry: LocationSearchEntry;
  score: number;
}

const FIELD_WEIGHTS = {
  title: 100,
  id: 80,
  city: 60,
  province: 50,
  kind: 40,
  address: 30,
} as const;

type SearchField = keyof typeof FIELD_WEIGHTS;

function fieldText(entry: LocationSearchEntry, field: SearchField): string {
  switch (field) {
    case "title":
      return entry.title;
    case "id":
      return entry.id;
    case "city":
      return entry.city ?? "";
    case "province":
      return entry.province ?? "";
    case "kind":
      return entry.kind;
    case "address":
      return entry.address ?? "";
  }
}

function tokenScoreInField(
  expandedField: string,
  token: string,
  weight: number
): number {
  const candidates = [token, ...searchAliasesFor(token)];
  let best = 0;
  for (const candidate of candidates) {
    if (!candidate) continue;
    if (expandedField.startsWith(candidate)) {
      best = Math.max(best, weight * 3);
    } else if (expandedField.includes(` ${candidate}`)) {
      best = Math.max(best, weight * 2);
    } else if (expandedField.includes(candidate)) {
      best = Math.max(best, weight);
    }
  }
  return best;
}

export function scoreLocationEntry(
  entry: LocationSearchEntry,
  tokens: string[]
): number {
  let score = 0;
  for (const token of tokens) {
    let best = 0;
    for (const field of Object.keys(FIELD_WEIGHTS) as SearchField[]) {
      const expanded = expandSearchText(fieldText(entry, field));
      best = Math.max(
        best,
        tokenScoreInField(expanded, token, FIELD_WEIGHTS[field])
      );
    }
    score += best;
  }
  return score;
}

/**
 * Ranks entries for a query: token-AND over the alias-expanded haystack,
 * then prefix > word-boundary > contains scoring per field. An empty query
 * returns the first `limit` entries in index order.
 */
export function rankLocationResults(
  entries: LocationSearchEntry[],
  query: string,
  options: { family?: LocationFamily | "all"; limit?: number } = {}
): RankedSearchResult[] {
  const { family = "all", limit = 50 } = options;
  const pool =
    family === "all"
      ? entries
      : entries.filter((entry) => entry.family === family);
  const tokens = tokenizeQuery(query);
  if (tokens.length === 0) {
    return pool.slice(0, limit).map((entry) => ({ entry, score: 0 }));
  }
  const ranked: RankedSearchResult[] = [];
  for (const entry of pool) {
    const haystack = [
      entry.title,
      entry.id,
      entry.kind,
      entry.city ?? "",
      entry.province ?? "",
      entry.address ?? "",
    ].join(" ");
    if (!matchesSearchQuery(haystack, query)) continue;
    ranked.push({ entry, score: scoreLocationEntry(entry, tokens) });
  }
  ranked.sort(
    (a, b) =>
      b.score - a.score ||
      normalizeForSearch(a.entry.title).localeCompare(
        normalizeForSearch(b.entry.title)
      )
  );
  return ranked.slice(0, limit);
}

export interface HighlightRange {
  start: number;
  end: number;
}

/**
 * Character ranges in `text` covered by any query token (or its aliases),
 * matched case-insensitively. Ranges are merged and sorted.
 */
export function highlightRanges(text: string, query: string): HighlightRange[] {
  const tokens = tokenizeQuery(query);
  if (tokens.length === 0) return [];
  const lower = text.toLowerCase();
  const ranges: HighlightRange[] = [];
  for (const token of tokens) {
    const candidates = [token, ...searchAliasesFor(token)];
    for (const candidate of candidates) {
      let from = 0;
      for (;;) {
        const index = lower.indexOf(candidate, from);
        if (index === -1) break;
        ranges.push({ start: index, end: index + candidate.length });
        from = index + Math.max(1, candidate.length);
      }
    }
  }
  ranges.sort((a, b) => a.start - b.start || a.end - b.end);
  const merged: HighlightRange[] = [];
  for (const range of ranges) {
    const last = merged[merged.length - 1];
    if (last && range.start <= last.end) {
      last.end = Math.max(last.end, range.end);
    } else {
      merged.push({ ...range });
    }
  }
  return merged;
}
