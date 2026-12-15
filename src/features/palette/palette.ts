/**
 * Command palette ranking (PG-21). Pure fuzzy matching: prefix beats
 * word-boundary beats subsequence, shorter titles win ties, and the
 * original order is the final stable tie-breaker so results are
 * deterministic for a given query.
 */

export interface PaletteItem {
  id: string;
  title: string;
  subtitle?: string;
  /** Translation key already resolved by the caller where needed. */
  group: string;
  path: string;
  keywords?: string;
}

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

/** Classic subsequence score; -1 when `needle` is not a subsequence. */
export function subsequenceScore(haystack: string, needle: string): number {
  if (!needle) return 0;
  let hi = 0;
  let score = 0;
  let streak = 0;
  for (const ch of needle) {
    let found = false;
    while (hi < haystack.length) {
      if (haystack[hi] === ch) {
        found = true;
        streak += 1;
        score += streak > 1 ? 2 : 1;
        hi += 1;
        break;
      }
      hi += 1;
      streak = 0;
    }
    if (!found) return -1;
  }
  return score;
}

export function scorePaletteItem(item: PaletteItem, rawQuery: string): number {
  const query = normalize(rawQuery);
  if (!query) return 0;
  const title = normalize(item.title);
  const haystack = `${title} ${normalize(item.subtitle ?? "")} ${normalize(item.keywords ?? "")}`;

  if (title === query) return 1000;
  if (title.startsWith(query)) return 800 - title.length;
  const wordBoundary = title
    .split(/[\s\-/]+/)
    .some((word) => word.startsWith(query));
  if (wordBoundary) return 600 - title.length;
  if (title.includes(query)) return 400 - title.indexOf(query);

  const sub = subsequenceScore(haystack, query);
  if (sub < 0) return -1;
  return sub - haystack.length / 100;
}

/**
 * Filters and ranks items for a query. An empty query returns the input
 * order untouched (callers prepend recents). Ties keep input order.
 */
export function rankPaletteItems<T extends PaletteItem>(
  items: readonly T[],
  rawQuery: string
): T[] {
  const query = normalize(rawQuery);
  if (!query) return [...items];
  return items
    .map((item, index) => ({
      item,
      index,
      score: scorePaletteItem(item, query),
    }))
    .filter((entry) => entry.score >= 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((entry) => entry.item);
}
