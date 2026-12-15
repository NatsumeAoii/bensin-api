/**
 * Currency and delta formatting for Indonesian Rupiah.
 *
 * Amounts are formatted with `Intl` currency style (IDR) in the active
 * locale: Indonesian renders `Rp 12.600`, English renders `IDR 12,600`
 * (comma grouping). Callers that know the active locale should pass it;
 * omitting it keeps the historical `id-ID` default so existing call sites
 * outside the history surfaces are unchanged.
 *
 * Zero semantics: a delta of exactly 0 renders without a sign (`Rp 0`),
 * positive deltas get `+`, negative deltas get `−`. `formatRupiah` itself
 * never produces `Rp -300` — `Intl` places the sign before the symbol.
 * Non-finite amounts render as an em dash rather than a fabricated price.
 */

const currencyCache = new Map<string, Intl.NumberFormat>();
const numberCache = new Map<string, Intl.NumberFormat>();
const compactCache = new Map<string, Intl.NumberFormat>();

/** Accepts app locales (`"id"`/`"en"`) as well as BCP 47 tags. */
export function resolveIntlLocale(locale?: string): string {
  if (!locale || locale === "id") return "id-ID";
  if (locale === "en") return "en-US";
  return locale;
}

function normalizeSpaces(value: string): string {
  // Intl uses a non-breaking space after `Rp`; normalize to a plain space
  // so copy/paste and string matching behave predictably.
  return value.replace(/[\u00a0\u202f]/g, " ");
}

function getCurrencyFormat(locale: string): Intl.NumberFormat {
  const key = resolveIntlLocale(locale);
  let formatter = currencyCache.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(key, {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    });
    currencyCache.set(key, formatter);
  }
  return formatter;
}

function getNumberFormat(locale: string): Intl.NumberFormat {
  const key = resolveIntlLocale(locale);
  let formatter = numberCache.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(key, {
      minimumFractionDigits: 0,
      maximumFractionDigits: 1,
    });
    numberCache.set(key, formatter);
  }
  return formatter;
}

/**
 * Formats an integer price as Rupiah in the given locale.
 *
 * @example
 * formatRupiah(12600)        // "Rp 12.600"
 * formatRupiah(12600, "en")  // "IDR 12,600"
 * formatRupiah(-300)         // "-Rp 300"
 */
export function formatRupiah(price: number, locale?: string): string {
  if (!Number.isFinite(price)) return "—";
  return normalizeSpaces(getCurrencyFormat(locale ?? "id-ID").format(price));
}

/**
 * Formats a price for display, handling the null (unavailable) case.
 * Zero is a real formatted value (`Rp 0`), not "unavailable" — unavailable
 * is represented by `null` in the API payloads.
 *
 * @example
 * formatPrice(12600)                 // "Rp 12.600"
 * formatPrice(null)                  // "Tidak Tersedia"
 * formatPrice(null, "Unavailable")   // "Unavailable"
 */
export function formatPrice(
  price: number | null,
  unavailableLabel: string = "Tidak Tersedia",
  locale?: string
): string {
  if (price === null) return unavailableLabel;
  return formatRupiah(price, locale);
}

/** Compact axis-style amount, e.g. `Rp 12,6 rb` (id) — for tight labels only. */
export function formatRupiahCompact(price: number, locale?: string): string {
  if (!Number.isFinite(price)) return "—";
  const key = resolveIntlLocale(locale);
  let formatter = compactCache.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(key, {
      notation: "compact",
      maximumFractionDigits: 1,
    });
    compactCache.set(key, formatter);
  }
  const sign = price < 0 ? "−" : "";
  return `${sign}Rp ${normalizeSpaces(formatter.format(Math.abs(price)))}`;
}

/**
 * Formats a percent value (already in percent units, e.g. `1.25` means
 * 1.25%) with a locale decimal separator and at most one fraction digit.
 * The value is unsigned; callers add the sign (see {@link formatDeltaRupiah}).
 */
export function formatPercent(percent: number, locale?: string): string {
  if (!Number.isFinite(percent)) return "—";
  return `${normalizeSpaces(getNumberFormat(locale ?? "id-ID").format(Math.abs(percent)))}%`;
}

/**
 * The one shared delta formatter: `+Rp 150 (+1,2%)`, `−Rp 300 (−2,5%)`,
 * `Rp 0 (0%)`. Pass `undefined` as the percent to omit the parenthetical.
 * Sign comes from the absolute delta, so the two parts can never disagree.
 */
export function formatDeltaRupiah(
  deltaAbsolute: number,
  deltaPercent?: number,
  locale?: string
): string {
  if (!Number.isFinite(deltaAbsolute)) return "—";
  const sign = deltaAbsolute > 0 ? "+" : deltaAbsolute < 0 ? "−" : "";
  const amount = `${sign}${formatRupiah(Math.abs(deltaAbsolute), locale)}`;
  if (deltaPercent === undefined || !Number.isFinite(deltaPercent)) {
    return amount;
  }
  const percentSign = deltaPercent > 0 ? "+" : deltaPercent < 0 ? "−" : "";
  return `${amount} (${percentSign}${formatPercent(deltaPercent, locale)})`;
}
