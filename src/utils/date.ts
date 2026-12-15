/**
 * Date formatting utilities.
 *
 * Two kinds of values flow through here and they must not be confused:
 *
 * - Timestamps (ISO 8601 with a time component, e.g. `synced_at`): rendered
 *   as relative time when recent, otherwise as an absolute calendar date in
 *   the Asia/Jakarta timezone — the timezone the prices are effective in.
 * - Date-only values (`YYYY-MM-DD`, e.g. history points): parsed as UTC
 *   calendar dates and formatted in UTC, so `2026-06-01` reads as 1 June in
 *   every timezone. `new Date("2026-06-01")` is UTC midnight; formatting it
 *   in a western local timezone would show 31 May.
 */

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Indonesian prices take effect in this zone; it has no DST, so conversions are stable. */
export const DATA_TIME_ZONE = "Asia/Jakarta";

const RELATIVE_UNITS: Array<{ unit: Intl.RelativeTimeFormatUnit; ms: number }> =
  [
    { unit: "day", ms: DAY_MS },
    { unit: "hour", ms: 60 * 60 * 1000 },
    { unit: "minute", ms: 60 * 1000 },
    { unit: "second", ms: 1000 },
  ];

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function resolveIntlLocale(locale: string): string {
  if (locale === "id") return "id-ID";
  if (locale === "en") return "en-US";
  return locale;
}

function unknownDateLabel(locale: string): string {
  return resolveIntlLocale(locale).startsWith("en")
    ? "Unknown date"
    : "Tanggal tidak diketahui";
}

/**
 * Parses a date-only `YYYY-MM-DD` string as a UTC calendar date.
 * Returns `null` for anything else, including impossible dates such as
 * `2026-02-31` (which `Date` would silently roll over to March).
 */
export function parseDateOnly(value: string): Date | null {
  const match = DATE_ONLY_PATTERN.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

/** True when `value` is a valid date-only string accepted by {@link parseDateOnly}. */
export function isDateOnly(value: string): boolean {
  return parseDateOnly(value) !== null;
}

const dateOnlyFormatters = new Map<string, Intl.DateTimeFormat>();

function getDateOnlyFormatter(
  locale: string,
  monthStyle: "long" | "short"
): Intl.DateTimeFormat {
  const key = `${resolveIntlLocale(locale)}:${monthStyle}`;
  let formatter = dateOnlyFormatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(resolveIntlLocale(locale), {
      day: "numeric",
      month: monthStyle,
      year: "numeric",
      timeZone: "UTC",
    });
    dateOnlyFormatters.set(key, formatter);
  }
  return formatter;
}

/**
 * Formats a history date (`YYYY-MM-DD`) for display in the active locale.
 * Date-only values are interpreted as UTC calendar dates so the shown day
 * never shifts with the viewer's timezone. Invalid input renders a localized
 * "unknown date" fallback instead of `Invalid Date`.
 */
export function formatDateOnly(
  value: string,
  locale: string = "id",
  monthStyle: "long" | "short" = "long",
  unknownLabel?: string
): string {
  const dateOnly = parseDateOnly(value);
  if (dateOnly) {
    return getDateOnlyFormatter(locale, monthStyle).format(dateOnly);
  }
  // Date-shaped but calendar-impossible (for example "2026-02-31") must not
  // fall through to the Date parser, which would roll it over to March.
  if (DATE_ONLY_PATTERN.test(value)) {
    return unknownLabel ?? unknownDateLabel(locale);
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return unknownLabel ?? unknownDateLabel(locale);
  }
  return new Intl.DateTimeFormat(resolveIntlLocale(locale), {
    day: "numeric",
    month: monthStyle,
    year: "numeric",
    timeZone: DATA_TIME_ZONE,
  }).format(parsed);
}

/** Today's date in Asia/Jakarta as a `YYYY-MM-DD` string (DST-free zone). */
export function jakartaDateString(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: DATA_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const byType = new Map(parts.map((p) => [p.type, p.value]));
  return `${byType.get("year")}-${byType.get("month")}-${byType.get("day")}`;
}

/**
 * Adds `days` (may be negative) to a `YYYY-MM-DD` string using UTC calendar
 * arithmetic. Returns the input unchanged when it is not a valid date-only
 * string, so callers never receive `Invalid Date` output.
 */
export function addDaysToDateString(value: string, days: number): string {
  const date = parseDateOnly(value);
  if (!date) return value;
  return new Date(date.getTime() + days * DAY_MS).toISOString().slice(0, 10);
}

const rtfCache = new Map<string, Intl.RelativeTimeFormat>();

function getRelativeTimeFormat(locale: string): Intl.RelativeTimeFormat {
  const key = resolveIntlLocale(locale);
  let rtf = rtfCache.get(key);
  if (!rtf) {
    rtf = new Intl.RelativeTimeFormat(key, { numeric: "always" });
    rtfCache.set(key, rtf);
  }
  return rtf;
}

function formatRelativeTime(date: Date, now: Date, locale: string): string {
  // Future timestamps (clock skew between the sync host and the viewer) are
  // clamped to "now" instead of falling through the unit loop.
  const diffMs = Math.max(0, now.getTime() - date.getTime());
  const rtf = getRelativeTimeFormat(locale);

  for (const { unit, ms } of RELATIVE_UNITS) {
    const value = Math.floor(diffMs / ms);
    if (value >= 1) {
      return rtf.format(-value, unit);
    }
  }

  return rtf.format(0, "second");
}

/**
 * Formats an ISO 8601 timestamp as relative time if < 7 days old,
 * otherwise as an absolute date in Asia/Jakarta.
 *
 * Invalid input returns a localized unknown-date label (overridable via
 * `unknownLabel`, e.g. with a translation key) instead of an
 * engine-dependent `Invalid Date` string. Future timestamps clamp to now.
 *
 * @param isoString - ISO 8601 timestamp string
 * @param now - Optional current date for testability (defaults to new Date())
 * @param locale - BCP 47 locale tag or app locale (`"id"` / `"en"`)
 * @param unknownLabel - Optional localized fallback for invalid input
 */
export function formatSyncTime(
  isoString: string,
  now: Date = new Date(),
  locale: string = "id",
  unknownLabel?: string
): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return unknownLabel ?? unknownDateLabel(locale);
  }
  const diffMs = now.getTime() - date.getTime();

  if (diffMs < SEVEN_DAYS_MS) {
    return formatRelativeTime(date, now, locale);
  }

  return new Intl.DateTimeFormat(resolveIntlLocale(locale), {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: DATA_TIME_ZONE,
  }).format(date);
}
