const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_SLUG_LENGTH = 100;

/**
 * Validates a slug parameter against the expected format.
 * A valid slug consists of lowercase alphanumeric segments separated by single hyphens,
 * with a maximum length of 100 characters.
 *
 * @param slug - The slug string to validate (may be undefined from route params)
 * @returns Type-narrowed boolean — true if slug is a valid, defined string
 */
export function isValidSlug(slug: string | undefined): slug is string {
  if (!slug || slug.length > MAX_SLUG_LENGTH) return false;
  return SLUG_PATTERN.test(slug);
}

/**
 * Converts arbitrary text to a URL/filename-safe slug: diacritics stripped,
 * lowercased, runs of non-alphanumerics collapsed to single hyphens.
 * Returns `"item"` for text with no alphanumeric characters so generated
 * filenames never end up empty.
 */
export function slugify(text: string): string {
  const slug = text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (slug.length === 0) return "item";
  if (slug.length <= MAX_SLUG_LENGTH) return slug;
  // Truncate on a segment boundary so the result always passes isValidSlug.
  return slug.slice(0, MAX_SLUG_LENGTH).replace(/-+$/g, "");
}

/**
 * Top-level route segments (current router + planned surfaces). User-owned
 * slugs (saved views, shortlist names) must never collide with these.
 */
export const RESERVED_SLUGS: ReadonlySet<string> = new Set([
  "harga",
  "provinsi",
  "nasional",
  "perubahan",
  "lokasi",
  "peringkat",
  "produk",
  "status",
  "api",
  "data",
  "tentang",
  "aksesibilitas",
  "cari",
  "offline",
]);

export function isReservedSlug(slug: string): boolean {
  return RESERVED_SLUGS.has(slug);
}

/**
 * Filename/URL slug for a product name. Uses the canonical product name
 * verbatim (pipeline `PRODUCT_CANONICAL_MAP` names) rather than guessing
 * aliases — only the character-level slug rules above are applied.
 */
export function productSlug(productName: string): string {
  return slugify(productName);
}
